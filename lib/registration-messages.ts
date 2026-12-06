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
  slug?: string | null
  website_short_url?: string | null
  ownerPhone: string
  editToken?: string | null
  agent?: boolean
}

/**
 * The owner message for a business an admin or agent registered and the owner
 * did not ask for. It is sent to the admin, who forwards it on — so it carries
 * the bot number for the owner to reply to.
 */
function buildOwnerMessage(biz: AdminAddedOwner): string {
  const slug = biz.slug || biz.username || ''
  const profile = slug ? `${SITE_URL}/u/${biz.username || slug}` : ''
  const website = slug ? (biz.website_short_url || `${SITE_URL}/site/${slug}`) : ''
  const setup = biz.editToken
    ? `${SITE_URL}/account-setup?token=${biz.editToken}`
    : `${SITE_URL}/portal`
  const channel = (process.env.CHANNEL_LINK || 'https://whatsapp.com/channel/0029Vb90F2B60eBcE52vnk1S').trim()
  const botNumber = botWhatsAppNumber()
  const botDisplay = botNumber ? `+${botNumber}` : ''

  return [
    `Good news! We've added *${biz.name}* to *WA Directory* to help more customers discover your business.`,
    '',
    'Your business was identified using publicly available information, such as business signs, advertising boards and other public listings.',
    '',
    '**Your business is now discoverable on Whatsapp across Zimbabwe!** 🇿🇼',
    '',
    'Customers can find you by:',
    '- Searching for your business name.',
    '- Looking for your products or services in a particular location.',
    '- Discovering what you offer from anywhere in Zimbabwe.',
    '',
    '🏪 **YOUR BUSINESS LISTING**',
    '',
    `Business ID: \`${biz.businessId}\``,
    `Username: \`@${biz.username}\``,
    '',
    '🌐 Business website:',
    website || `${SITE_URL}/site/${slug}`,
    '',
    '👤 Business profile:',
    profile || `${SITE_URL}/u/${biz.username}`,
    '',
    '🔑 **TAKE CONTROL OF YOUR LISTING**',
    '',
    'Set your password to access your business portal:',
    '',
    setup,
    '',
    'From your portal, you can:',
    '- Edit your business name, description, location and contact details.',
    '- Update your products and services.',
    '- Upload shop and product images.',
    '- Manage your online business presence.',
    '- Turn your website on or off',
    '',
    '📸 **ADD PRODUCTS DIRECTLY THROUGH WHATSAPP**',
    '',
    'No need to log in every time you want to add a product!',
    '',
    '1. Open our WhatsApp chatbot. - ' + (botDisplay || 'our bot number'),
    '2. Send a picture or pictures ( 5 maximum) at a time',
    '3. Follow the prompts to submit your product names, prices and photos.',
    '',
    'Your products can then appear on your business profile for customers to discover.',
    '',
    '💚 **IT\'S FREE TO GET STARTED!**',
    '',
    'Your business listing is free. There is no payment required to claim or manage your listing.',
    '',
    '💬 **NEED HUMAN ASSISTANCE?**',
    '',
    'Our support team is available on WhatsApp:',
    'https://wa.me/263773791864',
    'Send `REGISTER` if you\'re new, or follow the product upload option if your account is already linked.',
    '',
    '🤖 **WANT TO USE WA DIRECTORY?**',
    '',
    'Find businesses, products and services directly on WhatsApp using the same number.',
    '',
    '📢 **STAY CONNECTED**',
    '',
    'Join our WhatsApp channel to discover more about WA Directory, receive platform updates and learn about new features:',
    '',
    channel,
    '',
    'Know a friend, colleague or fellow business owner who could benefit from WA Directory? Forward this message and help us bring more Zimbabwean businesses online!',
    'They Just send REGISTER to ' + (botDisplay || 'our bot number'),
    '',
    'Thank you for being part of WA Directory. We\'re helping Zimbabwean businesses get discovered, one listing at a time! 🇿🇼',
  ]
    .filter(line => line !== '')
    .join('\n')
}

export function adminAddedOwnerMessage(biz: AdminAddedOwner): string {
  return buildOwnerMessage(biz)
}

/**
 * The owner message for a business an agent registered on their behalf after
 * finding it through publicly available information. Professional & sincere.
 */
export function agentAddedOwnerMessage(biz: AdminAddedOwner): string {
  return buildOwnerMessage(biz)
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
