# Supplier Order Notification — Simple Guide

> Local-only file. Do not commit, push, or deploy this file.

---

## Is it working right now?

**No. Not yet.**

Today, when a buyer places an order, only this happens:

1. Buyer types something like "order 2 bread, 1 cement".
2. Bot shows a "check your order" screen.
3. Buyer taps "Send order".
4. Buyer gets a WhatsApp link for each supplier.
5. Buyer taps that link — their own WhatsApp opens with the order already typed — and they send it to the supplier themselves.

So the supplier only gets the order **if the buyer taps the link and sends it**. The bot does NOT message the supplier automatically. That automatic part is not built yet.

---

## The WhatsApp template to submit to Meta

Before the bot can message a supplier automatically, Meta must approve a message template. (WhatsApp only lets you send free messages within 24 hours after the supplier last messaged you; outside that, you need an approved template.)

Go to **Meta Business Manager → WhatsApp Manager → Message Templates → Create Template** and use these exact values:

- **Name:** `new_order_supplier_alert`
- **Category:** Utility (if rejected, try Marketing)
- **Language:** English
- **Body (copy-paste exactly):**

```
New order on WA Directory 🧺

Hi {{1}}, you have a new order:

{{2}}

Reply to confirm, or send a question/photo and I'll pass it to the buyer.
```

- **Buttons:** add three Quick Reply buttons:
  1. `I can supply`
  2. `I can't supply`
  3. `Request contact` (shortened from "Request buyer contact" to fit WhatsApp's 20-character button limit)

Submit and wait for approval (a few hours to one day). You get an email when approved.

The two `{{1}}`, `{{2}}` are filled in automatically by the code:
- `{{1}}` = supplier's shop name (e.g. "Cart Fixture Bread")
- `{{2}}` = items ordered (e.g. "2x Zzcart Sourdough Round, 1x Zzcart Cement Sacks")

Note: the buyer's phone number is NOT included. The buyer's number is only shared when the buyer themselves sends the order via WhatsApp (their own number shows naturally), or when both sides agree.

**Meta will ask you for "sample text" for each variable when you submit. Use these exact sample values (copy-paste them into the sample fields):**

- Sample for `{{1}}` (shop name): `Cart Fixture Bread`
- Sample for `{{2}}` (items): `2x Zzcart Sourdough Round, 1x Zzcart Cement Sacks`

---

## What if the supplier has a question or wants to send a picture?

The supplier just replies to the notification message with text or a photo. The bot acts as a middleman and forwards it to the buyer (and back). Neither side ever sees the other's phone number. No extra button is needed — normal WhatsApp replies work.

Note: WhatsApp only allows 3 quick reply buttons per template, so the three buttons stay as: `I can supply`, `I can't supply`, `Request contact`.

## Where does the supplier's phone number come from?

You never type it. It comes from your database automatically.

Every shop that registers on WA Directory saves its WhatsApp number in the `businesses` table (the `phone` column). When a buyer orders "bread", the bot looks up which shop sells bread, finds that shop's row, and reads its phone. That phone is where the notification goes.

So as long as the supplier registered with a working WhatsApp number, the bot already has it.

---

## Do you need to do the coding yourself?

No. I already added the helper function (`notifySupplierOfOrder`) that sends this notification. What is NOT done yet is wiring it into the order flow (parsing "order 2 bread", showing the check screen, sending on tap). That is a bigger job.

If you want me to wire the whole thing so it works automatically, just say: **"wire the full order flow"** and I will do it.

Otherwise, the current wa.me link path (buyer taps to send) already works today with no changes.

---

## If you ever want to wire it yourself (simple version)

1. Open the file that saves orders to the database (the one that calls `createSupplyOrder`).
2. At the top, add: `import { notifySupplierOfOrder } from '@/lib/orders'`
3. Right after each order is saved, call:
   `notifySupplierOfOrder({ supplierPhone, buyerPhone, shopName, items })`
   - `supplierPhone` = the shop's phone from the database
   - `buyerPhone` = the buyer's number
   - `shopName` = the shop's name
   - `items` = short list like "2x Bread, 1x Cement"
4. Test with `WHATSAPP_DRY_RUN=1` in `.env.local` first (messages print in terminal, not sent to real phones). Remove that line when happy.
EOF