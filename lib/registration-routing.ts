import { getBotSetting, setBotSetting } from './bot-settings'
import { adminOperators } from './admin-actor'
import { digitsOnly } from './phone'
import { sendWhatsAppMessage } from './whatsapp'
import { agentReceiptMessage, forwardingMessage, type ForwardingBundle } from './registration-messages'
import { adminAlertsEnabled } from './admin-alerts'

// Who is told what when a business is registered.
//
// Two flows exist:
//   • the owner registered themselves → the confirmation goes straight to them.
//   • an admin or agent registered someone else → the owner message goes to the
//     admin numbers, who forward it by hand from their own WhatsApp. The agent
//     only gets a receipt, never the owner's number.
//
// The dashboard Settings screen edits this; it is stored in bot_settings so no
// migration is needed.

export const ROUTING_KEY = 'registration_routing'

export interface RegistrationRouting {
  /** Extra numbers that receive owner messages for forwarding. Empty = all admins. */
  forwardTo: string[]
  /** Admin/agent registrations: send the owner message to admins to forward. */
  forwardOnAdminAdd: boolean
  /** Self-registrations: confirm to the owner straight away. */
  confirmSelfRegistration: boolean
  /** Tell the agent the message went to admin instead of sending it themselves. */
  agentReceipt: boolean
}

export const DEFAULT_ROUTING: RegistrationRouting = {
  forwardTo: [],
  forwardOnAdminAdd: true,
  confirmSelfRegistration: true,
  agentReceipt: true,
}

function normalizeNumbers(list: unknown): string[] {
  if (!Array.isArray(list)) return []
  return [...new Set(list.map(n => digitsOnly(String(n))).filter(n => n.length >= 10))].slice(0, 20)
}

export async function getRegistrationRouting(): Promise<RegistrationRouting> {
  const raw = await getBotSetting(ROUTING_KEY)
  if (!raw) return DEFAULT_ROUTING
  try {
    const parsed = JSON.parse(raw) as Partial<RegistrationRouting>
    return {
      forwardTo: normalizeNumbers(parsed.forwardTo),
      forwardOnAdminAdd: parsed.forwardOnAdminAdd !== false,
      confirmSelfRegistration: parsed.confirmSelfRegistration !== false,
      agentReceipt: parsed.agentReceipt !== false,
    }
  } catch {
    return DEFAULT_ROUTING
  }
}

export async function setRegistrationRouting(next: RegistrationRouting): Promise<boolean> {
  const clean: RegistrationRouting = {
    forwardTo: normalizeNumbers(next.forwardTo),
    forwardOnAdminAdd: next.forwardOnAdminAdd !== false,
    confirmSelfRegistration: next.confirmSelfRegistration !== false,
    agentReceipt: next.agentReceipt !== false,
  }
  return setBotSetting(ROUTING_KEY, JSON.stringify(clean))
}

/** The numbers that actually receive forwarding messages right now. */
export async function forwardingRecipients(routing?: RegistrationRouting): Promise<string[]> {
  const config = routing || (await getRegistrationRouting())
  if (config.forwardTo.length > 0) return config.forwardTo
  try {
    return (await adminOperators()).map(o => o.phone).filter(Boolean)
  } catch {
    return []
  }
}

export interface AdminAddedRoute {
  businessId: string
  name: string
  ownerPhone: string
  ownerMessage: string
  /** The number that added the listing (empty when nobody picked an operator). */
  actorPhone: string
  actorName: string
  via: 'admin' | 'agent'
}

/**
 * Hand an admin/agent registration to the admins for forwarding and tell the
 * agent it happened. Never throws: a failed WhatsApp send must not undo a
 * listing that is already written.
 */
export async function routeAdminAddedRegistration(
  route: AdminAddedRoute
): Promise<{ forwardedTo: number; agentNotified: boolean }> {
  const routing = await getRegistrationRouting()
  if (!routing.forwardOnAdminAdd) return { forwardedTo: 0, agentNotified: false }
  // Admin WhatsApp messages are switched off: do not forward copies to admin.
  if (!(await adminAlertsEnabled())) return { forwardedTo: 0, agentNotified: false }

  const recipients = await forwardingRecipients(routing)
  const actor = digitsOnly(route.actorPhone)
  const bundle: ForwardingBundle = {
    ownerMessage: route.ownerMessage,
    name: route.name,
    ownerPhone: route.ownerPhone,
    businessId: route.businessId,
    addedBy: route.actorName || (actor ? `+${actor}` : ''),
    via: route.via,
  }

  let forwardedTo = 0
  for (const number of recipients) {
    try {
      if (await sendWhatsAppMessage(`+${number}`, forwardingMessage(bundle))) forwardedTo++
    } catch {
      // Best effort: the next admin number still gets a copy.
    }
  }

  // The agent is not an admin (no forwarding copy landed with them), so all
  // they need to know is that admin will pass it on.
  let agentNotified = false
  if (routing.agentReceipt && actor && !recipients.includes(actor)) {
    try {
      agentNotified = await sendWhatsAppMessage(
        `+${actor}`,
        agentReceiptMessage({
          name: route.name,
          ownerPhone: route.ownerPhone,
          admins: Math.max(forwardedTo, 1),
        })
      )
    } catch {
      agentNotified = false
    }
  }

  return { forwardedTo, agentNotified }
}
