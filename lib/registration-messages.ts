import { SITE_URL } from './site-url'
import { digitsOnly } from './phone'

// Every WhatsApp message that follows a business registration lives here, so
// the wording is one place instead of three (web form, bot, admin add).

/** The bot's own number, for owners who want to reply to it directly. */
export function botWhatsAppNumber(): string {
  return digitsOnly(process.env.WHATSAPP_BOT_NUMBER || '')
}

/** "Message our bot: +263…" — omitted when the env is not set. */
export function botContactLine(): string {
  const number = botWhatsAppNumber()
  if (!number) return ''
  return `💬 Questions? WhatsApp our bot: +${number}`
}

export interface OwnerConfirmation {
  name: string
  businessId: string
  username: string
}

/**
 * The owner who registered themselves (bot or web). There is no payment and no
 * EcoCash step: the listing is free, and approval unlocks the website link,
 * the portal link and product photo uploads.
 */
export function selfRegistrationMessage(biz: OwnerConfirmation): string {
  return [
    `🏪 *${biz.name}* has been submitted for review.`,
    '',
    `Business ID: ${biz.businessId}`,
    `Username: @${biz.username}`,
    '',
    'Our team will review your listing within 24 hours.',
    '',
    'Once approved you receive:',
    '🌐 your website link',
    '🔑 your portal link',
    '',
    'You will also be able to upload images of your shop items.',
    '',
    '💚 Listing is free — there is no payment to make.',
  ].join('\n')
}

export interface AdminAddedOwner {
  name: string
  businessId: string
  username: string
  ownerPhone: string
  editToken?: string | null
}

/**
 * The owner message for a business an admin or agent registered and the owner
 * did not ask for. It is sent to the admin, who forwards it on — so it carries
 * the bot number for the owner to reply to.
 */
export function adminAddedOwnerMessage(biz: AdminAddedOwner): string {
  const setup = biz.editToken
    ? [
        `🔐 Set your portal password: ${SITE_URL}/account-setup?token=${biz.editToken}`,
        `✏️ Edit your listing: ${SITE_URL}/edit?token=${biz.editToken}`,
      ]
    : [`🔑 Portal: ${SITE_URL}/portal`]

  return [
    `🏪 *${biz.name}* has been added on WA Directory for you.`,
    '',
    `Business ID: ${biz.businessId}`,
    `Username: @${biz.username}`,
    '',
    'Finish the last steps so the listing is yours to control:',
    ...setup,
    '',
    '📸 From the portal you can upload images of your shop items.',
    `Customers' cart and order replies come to this number (+${digitsOnly(biz.ownerPhone)}).`,
    '',
    '💚 Listing is free — there is no payment to make.',
    botContactLine(),
  ]
    .filter(line => line !== '')
    .join('\n')
}

export interface ForwardingBundle {
  ownerMessage: string
  name: string
  ownerPhone: string
  addedBy: string
  via: 'admin' | 'agent'
  businessId: string
}

/** What lands on the admin's phone: the exact text to forward to the owner. */
export function forwardingMessage(bundle: ForwardingBundle): string {
  return [
    `📤 *Forward this to the owner* — ${bundle.name}`,
    `Business ID: ${bundle.businessId}`,
    `Owner number: +${digitsOnly(bundle.ownerPhone)}`,
    `Added by: ${bundle.addedBy || 'admin'} (${bundle.via})`,
    '',
    'Copy the message between the lines and forward it:',
    '———',
    bundle.ownerMessage,
    '———',
  ].join('\n')
}

/** Receipt for an agent: they never contact the owner, the admin forwards. */
export function agentReceiptMessage(biz: { name: string; ownerPhone: string; admins: number }): string {
  return [
    `✅ *${biz.name}* is registered.`,
    `Owner: +${digitsOnly(biz.ownerPhone)}`,
    '',
    'The owner message has been sent to admin for forwarding.',
    `Admin will forward it to the owner${biz.admins > 1 ? ` (${biz.admins} admins notified)` : ''}.`,
  ].join('\n')
}
