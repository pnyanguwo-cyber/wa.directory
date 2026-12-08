import { describe, it, expect, vi, beforeEach } from 'vitest'

// These tests use the real admin-actor / registration-routing / admin-owner-invite
// code. Only the storage (bot_settings), WhatsApp transport and the request
// cookie are replaced, so the assertions cover the shipped routing logic.

const ROOT = '263773791864' // lib/admin-actor.ts SUPER_ADMIN
const AGENT = '263772222222'
const OTHER_ADMIN = '263771111111'
const OWNER = '263770000001'

const h = vi.hoisted(() => ({
  settings: new Map<string, string>(),
  sends: [] as Array<{ to: string; text: string }>,
  cookie: '',
}))

vi.mock('@/lib/bot-settings', () => ({
  getBotSetting: vi.fn(async (key: string) => h.settings.get(key) ?? ''),
  setBotSetting: vi.fn(async (key: string, value: string) => {
    h.settings.set(key, value)
    return true
  }),
}))

vi.mock('@/lib/whatsapp', () => ({
  sendWhatsAppMessage: vi.fn(async (to: string, text: string) => {
    h.sends.push({ to, text })
    return true
  }),
}))

vi.mock('next/headers', () => ({
  cookies: () => ({
    get: (name: string) =>
      name === 'admin_actor' && h.cookie ? { value: h.cookie } : undefined,
  }),
}))

import { adminOperators } from '@/lib/admin-actor'
import { inviteAdminAddedOwner } from '@/lib/admin-owner-invite'
import { selfRegistrationMessage } from '@/lib/registration-messages'

function setSetting(key: string, value: unknown) {
  h.settings.set(key, JSON.stringify(value))
}

function sentTo(number: string) {
  return h.sends.filter(s => s.to === `+${number}`)
}

beforeEach(() => {
  h.settings.clear()
  h.sends.length = 0
  h.cookie = ''
  process.env.ADMIN_WHATSAPP = ''
  process.env.SUPER_ADMIN_WHATSAPP = ROOT
})

describe('agent numbers — visibility', () => {
  it('an agent-only number is not an admin operator (so it gets no admin menu or "Acting as" entry)', async () => {
    setSetting('admin_allowlist', [OTHER_ADMIN])
    setSetting('agent_allowlist', [AGENT])

    const operators = await adminOperators()

    expect(operators.map(o => o.phone)).not.toContain(AGENT)
    expect(operators.find(o => o.phone === OTHER_ADMIN)?.agent).toBe(false)
  })

  it('appointing an agent does not add them to the admin allowlist', async () => {
    setSetting('admin_allowlist', [])
    setSetting('agent_allowlist', [AGENT])

    expect((await adminOperators()).map(o => o.phone)).toEqual([ROOT])
  })

  it('an agent who is also on the admin allowlist is tagged as an agent', async () => {
    setSetting('admin_allowlist', [AGENT])
    setSetting('agent_allowlist', [AGENT])

    const operator = (await adminOperators()).find(o => o.phone === AGENT)
    expect(operator?.agent).toBe(true)
    expect(operator?.superAdmin).toBe(false)
  })
})

describe('agent registers a business for someone else', () => {
  it('sends the owner message to the admins for forwarding, and never to the owner', async () => {
    setSetting('admin_allowlist', [AGENT])
    setSetting('agent_allowlist', [AGENT])

    const result = await inviteAdminAddedOwner({
      name: 'Acme Bakery',
      businessId: 'WA-100',
      username: 'acmebakery',
      slug: 'acme-bakery',
      ownerPhone: OWNER,
      editToken: 'token-123',
      actorPhone: AGENT,
      actorName: 'Agent One',
    })

    expect(result.ownerInvited).toBe(true)
    expect(result.forwardedTo).toBe(2) // root + the agent, who is also on the admin list
    expect(sentTo(OWNER)).toHaveLength(0)

    const toRoot = sentTo(ROOT)
    expect(toRoot).toHaveLength(1)
    expect(toRoot[0].text).toContain('Forward this to the owner')
    expect(toRoot[0].text).toContain('Added by: Agent One (agent)')
    expect(toRoot[0].text).toContain('Business ID: WA-100')
    // The forwardable owner message is quoted inside the admin bundle.
    expect(toRoot[0].text).toContain('Your business is now discoverable on Whatsapp')

    // Default routing means the agent is also a forwarding recipient, so they
    // get the admin bundle itself — not the short receipt.
    const toAgent = sentTo(AGENT)
    expect(toAgent).toHaveLength(1)
    expect(toAgent[0].text).toContain('Forward this to the owner')
    expect(toAgent[0].text).not.toContain('The owner message has been sent to admin')
  })

  it('gives the agent only a receipt when forwarding is limited to other admin numbers', async () => {
    setSetting('admin_allowlist', [AGENT])
    setSetting('agent_allowlist', [AGENT])
    setSetting('registration_routing', {
      forwardTo: [ROOT],
      forwardOnAdminAdd: true,
      confirmSelfRegistration: true,
      agentReceipt: true,
    })

    await inviteAdminAddedOwner({
      name: 'Acme Bakery',
      businessId: 'WA-100',
      username: 'acmebakery',
      ownerPhone: OWNER,
      actorPhone: AGENT,
      actorName: 'Agent One',
    })

    expect(sentTo(ROOT)[0].text).toContain('Forward this to the owner')

    const receipt = sentTo(AGENT)
    expect(receipt).toHaveLength(1)
    expect(receipt[0].text).toContain('is registered.')
    expect(receipt[0].text).toContain('The owner message has been sent to admin for forwarding.')
    // The receipt still prints the owner's number, despite the Settings hint
    // that the agent never sees it.
    expect(receipt[0].text).toContain(`Owner: +${OWNER}`)
  })

  it('does not treat the listing as the agent\'s own when the owner number equals the agent number', async () => {
    setSetting('admin_allowlist', [AGENT])
    setSetting('agent_allowlist', [AGENT])
    setSetting('registration_routing', {
      forwardTo: [ROOT],
      forwardOnAdminAdd: true,
      confirmSelfRegistration: true,
      agentReceipt: true,
    })

    await inviteAdminAddedOwner({
      name: 'Agent One Trading',
      businessId: 'WA-101',
      username: 'agentone',
      ownerPhone: AGENT, // entered as the owner's number
      actorPhone: AGENT, // …but this is the agent's own number
      actorName: 'Agent One',
    })

    // Still routed as a third-party registration: admin gets the forward,
    // the agent gets a receipt, and nothing says "submitted for review".
    expect(sentTo(ROOT)[0].text).toContain('Forward this to the owner')
    expect(sentTo(AGENT)[0].text).toContain('The owner message has been sent to admin for forwarding.')
    expect(h.sends.some(s => /submitted for review/i.test(s.text))).toBe(false)
  })
})

describe('owner registers their own business', () => {
  it('the self-registration confirmation is a "submitted for review" message, not a forwarding bundle', () => {
    const text = selfRegistrationMessage({
      name: 'Acme Bakery',
      businessId: 'WA-100',
      username: 'acmebakery',
    })

    expect(text).toContain('has been submitted for review')
    expect(text).toContain('Our team will review your listing within 24 hours.')
    expect(text).not.toContain('Forward this to the owner')
    expect(text).not.toContain('sent to admin for forwarding')
  })
})
