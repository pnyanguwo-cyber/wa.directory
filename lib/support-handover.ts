import { getSupabase } from './supabase-server'
import { digitsOnly } from './phone'
import { transcriptFor } from './bot-log'
import { sendWhatsAppMessage } from './whatsapp'
import { SITE_URL } from './site-url'

// Human handover for conversations the bot got wrong.
//
// The WhatsApp bot detects the dead end (see the triggers below) and calls
// POST /api/support/escalate. This module records the handover, tells the
// person a human is coming, and pings the admin with enough context to reply
// straight from Admin → Chats.
//
// Triggers worth escalating — the same list this table's `reason` encodes:
//   owner_question  — a listing owner asks about their own listing/website
//   misunderstood   — the bot's reply clearly answered a different question
//   stuck           — the same question 3+ times, or 3 turns with no progress
//   complaint       — "this is wrong", "you are useless", "refund"
//   human_requested — "person", "human", "manager", "call me"
//   other           — anything a human decides to take over

export interface HandoverInput {
  phone: string
  reason?: string
  note?: string
  source?: string
  /** Send the "a person will reply" message to the person (default true). */
  replyToUser?: boolean
}

export interface HandoverResult {
  ok: boolean
  id?: string
  businessName?: string
  error?: string
}

const REASON_LABELS: Record<string, string> = {
  misunderstood: 'AI answered the wrong thing',
  owner_question: 'Owner asked about their own listing',
  complaint: 'Complaint',
  human_requested: 'Asked for a person',
  stuck: 'Stuck / repeated question',
  other: 'Handed over',
}

export function handoverReasonLabel(reason: string): string {
  return REASON_LABELS[reason] || REASON_LABELS.other
}

async function findBusiness(digits: string) {
  const supabase = getSupabase()
  const variants = [digits]
  if (digits.startsWith('263')) variants.push('0' + digits.slice(3))
  else if (digits.startsWith('0')) variants.push('263' + digits.slice(1))
  // Both number shapes can exist on different rows, so take the first rather
  // than maybeSingle(), which errors when two rows match.
  const { data } = await supabase
    .from('businesses')
    .select('id, name, phone, slug, username, verified, payment_status')
    .in('phone', variants)
    .limit(1)
  return ((data || [])[0] || null) as
    | {
        id: string
        name: string
        phone: string | null
        slug: string | null
        username: string | null
        verified: boolean
        payment_status: string | null
      }
    | null
}

/** Last few lines of the conversation, trimmed for a WhatsApp admin alert. */
async function recentLines(phone: string, count = 4): Promise<string[]> {
  const messages = await transcriptFor(phone, 30)
  return messages
    .slice(-count)
    .map(m => {
      const who = m.dir === 'in' ? '👤' : '🤖'
      const body = String(m.body || '').replace(/\s+/g, ' ').trim()
      return `${who} ${body.length > 110 ? body.slice(0, 109) + '…' : body}`
    })
    .filter(line => line.length > 3)
}

export async function createHandover(input: HandoverInput): Promise<HandoverResult> {
  const digits = digitsOnly(input.phone || '')
  if (digits.length < 8) return { ok: false, error: 'A valid phone number is required.' }

  try {
    const supabase = getSupabase()
    const business = await findBusiness(digits)
    const reason = (input.reason || 'other').trim() || 'other'
    const note = (input.note || '').slice(0, 1000)

    const { data, error } = await supabase
      .from('support_handovers')
      .insert({
        phone: digits,
        business_id: business?.id || null,
        business_name: business?.name || '',
        reason,
        note,
        source: input.source || 'bot',
        status: 'open',
      })
      .select('id')
      .single()

    if (error || !data) return { ok: false, error: error?.message || 'Could not record the handover' }

    // Tell the person a human is taking over — this also reopens the 24h
    // window for the admin's reply if it was about to close.
    if (input.replyToUser !== false) {
      try {
        await sendWhatsAppMessage(
          digits,
          [
            '🙋 *Passed to our team*',
            '',
            'Thanks for your patience — a person from WA Directory will reply in this chat.',
            '',
            "You don't need to send it again; they can see this conversation.",
          ].join('\n')
        )
      } catch {
        // Best-effort: the handover row is what matters.
      }
    }

    // Admin alert with the context to reply without opening the portal first.
    const admin = (process.env.ADMIN_WHATSAPP || '').replace(/\D/g, '')
    if (admin) {
      try {
        const lines = await recentLines(digits)
        const facts = business
          ? [
              `Listing: *${business.name}*${business.username ? ` (@${business.username})` : ''}`,
              `Status: ${business.verified ? 'verified' : 'not verified'} · ${business.payment_status || 'unknown'}`,
              `Page: ${SITE_URL}/business/${business.slug || business.username || business.id}`,
              business.verified ? `Website: ${SITE_URL}/site/${business.slug || business.username || business.id}` : '',
            ].filter(Boolean)
          : ['No listing found for this number.']

        await sendWhatsAppMessage(
          '+' + admin,
          [
            `🙋 *Handover: ${handoverReasonLabel(reason)}*`,
            '',
            `Number: +${digits}`,
            ...facts,
            note ? `\nWhy: ${note}` : '',
            lines.length ? `\nRecent chat:\n${lines.join('\n')}` : '',
            '',
            `Reply from Admin → Chats, or open ${SITE_URL}/admin`,
          ]
            .filter(Boolean)
            .join('\n')
        )
      } catch (e) {
        console.error('[support] admin alert failed:', e)
      }
    }

    return { ok: true, id: String((data as { id: string }).id), businessName: business?.name || '' }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Handover failed' }
  }
}

/**
 * Cheap count for the nav badge and the alert poll. Returns 0 when the table
 * has not been migrated yet, so the portal never breaks on it.
 */
export async function openHandoverCount(): Promise<number> {
  try {
    const { count, error } = await getSupabase()
      .from('support_handovers')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'open')
    if (error) return 0
    return count || 0
  } catch {
    return 0
  }
}

export async function listHandovers(limit = 200) {
  const { data, error } = await getSupabase()
    .from('support_handovers')
    .select('*')
    .order('status', { ascending: true }) // 'open' sorts before 'resolved'
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw new Error(error.message)
  return data || []
}

export async function resolveHandover(id: string, resolution = ''): Promise<{ ok: boolean; error?: string }> {
  const { error } = await getSupabase()
    .from('support_handovers')
    .update({
      status: 'resolved',
      resolution: (resolution || '').slice(0, 1000),
      resolved_at: new Date().toISOString(),
    })
    .eq('id', id)
  if (error) return { ok: false, error: error.message }
  return { ok: true }
}
