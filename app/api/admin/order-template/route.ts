import { NextResponse } from 'next/server'
import { adminGuard } from '@/lib/admin-auth'
import { sendWhatsAppTemplateTracked } from '@/lib/whatsapp'
import { SUPPLIER_ORDER_TEMPLATE } from '@/lib/orders'
import { recordOrderAlertResult, orderAlertHealth } from '@/lib/order-alert-health'
import { digitsOnly } from '@/lib/phone'

export const dynamic = 'force-dynamic'

/** Current health of the supplier order template, for the Settings card. */
export async function GET() {
  const denied = adminGuard()
  if (denied) return denied
  return NextResponse.json({ template: SUPPLIER_ORDER_TEMPLATE, health: await orderAlertHealth() })
}

// Sample content mirrors the template's own example, so a test arrives looking
// exactly like a real order alert. The admin can override both values.
const SAMPLE_SHOP = 'ZimBuild Supplies'
const SAMPLE_ITEMS = '5x Cement (50kg), 10x River Sand (wheelbarrow)'

/**
 * Admin: send the approved supplier order template to a test number, without
 * placing an order. Returns Meta's refusal text when the send is rejected, so
 * a broken template name/language/parameter count is visible in the portal
 * instead of only in the server logs.
 */
export async function POST(request: Request) {
  const denied = adminGuard()
  if (denied) return denied

  const body = (await request.json().catch(() => ({}))) as {
    phone?: string
    shop?: string
    items?: string
  }

  // Accept 0777240444 or 263777240444; Meta wants the country code.
  let digits = digitsOnly(String(body.phone || ''))
  if (digits.startsWith('0')) digits = `263${digits.slice(1)}`
  if (digits.length < 11) {
    return NextResponse.json(
      { error: 'Enter the full number, e.g. 0777240444 or 263777240444.' },
      { status: 400 }
    )
  }

  const shop = String(body.shop || '').trim().slice(0, 60) || SAMPLE_SHOP
  const items = String(body.items || '').trim().slice(0, 200) || SAMPLE_ITEMS

  const result = await sendWhatsAppTemplateTracked(digits, SUPPLIER_ORDER_TEMPLATE, [shop, items])
  // A test is a real check: it refreshes the health card and flags the admins
  // if the template is refused (throttled inside the health module).
  const health = await recordOrderAlertResult({
    ok: result.ok,
    to: digits,
    shopName: shop,
    errorTitle: result.errorTitle,
    errorCode: result.errorCode,
  })
  if (!result.ok) {
    return NextResponse.json(
      {
        error:
          result.errorTitle ||
          `Meta refused the template${result.errorCode ? ` (code ${result.errorCode})` : ''}.`,
      },
      { status: 502 }
    )
  }

  return NextResponse.json({ ok: true, to: `+${digits}`, template: SUPPLIER_ORDER_TEMPLATE, health })
}
