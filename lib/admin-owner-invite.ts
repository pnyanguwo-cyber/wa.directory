import { sendWhatsAppMessage } from './whatsapp'
import { digitsOnly } from './phone'
import { adminAddedOwnerMessage, agentAddedOwnerMessage } from './registration-messages'
import { adminOperators } from './admin-actor'
import { getRegistrationRouting, routeAdminAddedRegistration } from './registration-routing'
import { adminAlertsEnabled } from './admin-alerts'

// One place for "an admin registered this on someone else's behalf".
//
// Registration messages are routed to the admins for forwarding by default
// (Settings → Registration messages), and straight to the owner when that is
// switched off. Both the Add Business form and the mass-upload queue need the
// same rule, so the owner message is built and routed here instead of being
// duplicated in each route.

export interface AdminOwnerInvite {
  name: string
  businessId: string
  username: string
  slug?: string | null
  website_short_url?: string | null
  ownerPhone: string
  editToken?: string | null
  /** The admin doing the work, for the forwarding attribution line. */
  actorPhone?: string | null
  actorName?: string | null
}

export interface OwnerInviteResult {
  ownerInvited: boolean
  forwardedTo: number
}

export async function inviteAdminAddedOwner(
  invite: AdminOwnerInvite
): Promise<OwnerInviteResult> {
  const ownerDigits = digitsOnly(invite.ownerPhone)
  if (!ownerDigits) return { ownerInvited: false, forwardedTo: 0 }

  const actorPhone = digitsOnly(invite.actorPhone || '')
  const operators = await adminOperators()
  const operator = operators.find(o => o.phone === actorPhone)
  const via = operator?.agent ? 'agent' : 'admin'

  const ownerMessage =
    via === 'agent'
      ? agentAddedOwnerMessage({
          name: invite.name,
          businessId: invite.businessId,
          username: invite.username,
          slug: invite.slug,
          website_short_url: invite.website_short_url,
          ownerPhone: `+${ownerDigits}`,
          editToken: invite.editToken,
          agent: true,
        })
      : adminAddedOwnerMessage({
          name: invite.name,
          businessId: invite.businessId,
          username: invite.username,
          slug: invite.slug,
          website_short_url: invite.website_short_url,
          ownerPhone: `+${ownerDigits}`,
          editToken: invite.editToken,
        })

  const routing = await getRegistrationRouting()

  // When admin WhatsApp messages are switched off, do not send the forwarding
  // copy to admin numbers — send the owner message directly instead.
  const canForward = routing.forwardOnAdminAdd && (await adminAlertsEnabled())

  if (canForward) {
    const result = await routeAdminAddedRegistration({
      businessId: invite.businessId,
      name: invite.name,
      ownerPhone: `+${ownerDigits}`,
      ownerMessage,
      actorPhone,
      actorName: invite.actorName || '',
      via,
    })
    return { ownerInvited: result.forwardedTo > 0, forwardedTo: result.forwardedTo }
  }

  // Forwarding switched off: tell the owner ourselves so the listing is never
  // stranded without its setup links.
  const sent = await sendWhatsAppMessage(`+${ownerDigits}`, ownerMessage).catch(() => false)
  return { ownerInvited: sent, forwardedTo: 0 }
}
