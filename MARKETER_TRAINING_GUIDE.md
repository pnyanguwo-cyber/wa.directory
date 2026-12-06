# WA Directory — Marketer Training Guide

**Who this is for:** Company marketers and support staff who need to understand how WA Directory works, talk to customers, and know how to escalate and resolve issues.

**How to use this guide:** Read it top to bottom once. After that, use the "Issue playbook" section when something goes wrong. Each section has an **Image prompt** block — copy it into ChatGPT (or any image generator) to create a visual you can show your team while you explain.

**Last updated:** 2026-12-01

---

## 1. What WA Directory is

WA Directory is a Zimbabwean business directory that lives on WhatsApp. People find local businesses (plumbers, bakers, shops, services) by sending a normal WhatsApp message. Businesses get a free listing, a public profile page, and a WhatsApp shop where customers can order.

There are two doors into the same system:

- **WhatsApp bot** — the main door. Customers and owners chat with the bot number (+263 716 150 206) in plain text.
- **Web app** (wadirectory.co.zw) — a website with the same directory, owner portals, and an admin dashboard.

Everything shares one database, so a change on WhatsApp shows up on the web and vice versa.

### Image prompt
> Generate a clean, friendly infographic showing a WhatsApp chat bubble on the left connecting via a dotted line to a web browser window on the right, with a small database cylinder in the middle. Title: "One system, two doors". Flat modern style, green and white color scheme, simple icons, no text beyond the title. Aspect ratio 16:9.

---

## 2. The four kinds of people who use the system

### A. Customers (buyers)
- Send a WhatsApp message like "bread chinhoyi" and get matching businesses.
- Can send photos or voice notes; the bot reads them and finds matches.
- Can place orders, post "needs" (requests for quotes), and accept quotes.
- Never need an account.

### B. Business owners
- Register their business via WhatsApp ("register") or the web form.
- Get a public profile page, a mini-website, and a WhatsApp shop catalog.
- Can pay for premium features (premium listing, bidding for #1 spot, IT support packages).
- Manage conversations and orders in the owner portal.

### C. Agents
- People who register businesses on behalf of owners (e.g., a marketing agent signs up a shop).
- The bot forwards registration messages to admins/agents for handling.
- Agents get a receipt message; they do not see the owner's private number unless authorised.

### D. Admins
- The owner number plus allowlisted admins.
- Approve listings, verify businesses, handle category/city/area requests.
- Send broadcasts, view reports, manage pricing and settings.
- Have access to the web admin dashboard.

### E. Marketers (you)
- Promote WA Directory to businesses and customers.
- Help owners get listed, explain features, handle first-line questions.
- Escalate technical issues to admins.

### Image prompt
> Generate a simple diagram with five stick-figure personas in a row, each with a label and icon: Customer (shopping bag), Business Owner (storefront), Agent (handshake), Admin (shield), Marketer (megaphone). Light background, green accent color, flat illustration style. Aspect ratio 16:9.

---

## 3. How a customer finds a business (search)

1. Customer sends a message like `bread chinhoyi` (product + town).
2. The bot searches the directory and returns up to 5 matching businesses.
3. Customer replies with a number (1–5) to get the contact card (WhatsApp tap or call number).
4. If no town is given (just `plumber`), the bot asks for the town or uses shared location to rank closest first.
5. Photos and voice notes are read by AI and turned into a search.

**Key points for marketers:**
- Search is free and instant.
- Results are ranked by verification, payment, and bids (#1 spot).
- A business must be verified to appear.

### Image prompt
> Generate a step-by-step flow diagram: phone screen showing "bread chinhoyi" → arrow → search results list with 5 rows → arrow → contact card with call button. Clean, minimal, green/white, WhatsApp-style. Aspect ratio 16:9.

---

## 4. How a business gets registered

Registration can happen on WhatsApp or the web.

**WhatsApp path:**
1. Owner sends `register`.
2. Bot asks for: name, category, city, phone, area, description, prices, website, catalog link.
3. Owner can send photos/voice notes mid-registration; the bot reads them into the form. A photo doubles as the queued logo.
4. At the end, payment is requested (if charging is on).
5. Admin receives a notice and approves/verifies.

**Web path:**
1. Owner goes to the website and uploads up to 4 images (business card, flyer, etc.).
2. AI reads the images and pre-fills the form.
3. Owner reviews and submits.
4. Same approval/payment flow.

**After approval:**
- The business goes live with a public profile page, a mini-website, and a WhatsApp shop.
- The owner gets a welcome message with links (profile, website, portal, channel).
- Products can be listed **with or without photos**: send a photo + "name price", or add name + price from the portal (photo optional). Website, portfolio and channel update automatically.

**Categories and locations are checked:** If the owner's wording doesn't exactly match an existing category, it becomes a "category request" that an admin must approve or connect to an existing category. Locations (city/area) are approved automatically when the business is verified.

### Image prompt
> Generate a vertical flowchart: "Start registration" → "Fill details (name, category, city, phone...)" → "Upload photos (optional)" → "Payment" → "Admin approves" → "Goes live with profile + mini-site + WhatsApp shop". Rounded boxes, green arrows, white background. Aspect ratio 9:16 (portrait).

---

## 5. How orders work

- A customer sends `order 2 bread, 1 cake`.
- The bot matches the shop they're viewing first, then every active supplier's shelf.
- One ✅ sends the order to all matching suppliers.
- Suppliers see it on their board (`orders`) and tap ✅ to confirm; the buyer is pinged instantly with a chat link.
- Customer tracks status with `myorders`.

**Typed orders are powerful** because one message can reach many suppliers at once.

### Image prompt
> Generate an illustration of one WhatsApp message "order 2 bread, 1 cake" splitting into three arrows pointing to three different shop icons, each showing a green checkmark. Title: "One order, many suppliers". Flat style, green/white. Aspect ratio 16:9.

---

## 6. Buyer needs and quotes (negotiation)

- A customer posts a need (e.g., "I need a plumber in Harare").
- The need gets an RQ id (e.g., RQ-7181) and is broadcast to suppliers.
- Suppliers reply with quotes: `RQ-7181 USD 45 delivered`.
- The buyer sees quote cards and taps ✅ to accept.
- The winner gets the contact card; the need closes; late quotes stop relaying.

**Admin commands:** `needs`, `quotes RQ-7181`, `close RQ-7181`, `reopen RQ-7181`.

### Image prompt
> Generate a flow: buyer posts need (RQ-7181) → three supplier quote cards appear → buyer taps accept on one → that supplier gets a green checkmark and contact card, others fade. Clean infographic, green/white. Aspect ratio 16:9.

---

## 7. Bidding for the #1 spot

Businesses can bid to be the top result in a category + town.

- `bid` opens the bid menu.
- `bid plumbing harare 2` places a $2 one-time bid. The winner holds #1 indefinitely until someone outbids them or an admin resets the auction.
- `bid plumbing nationwide 1` places a $1 one-time nationwide bid (covers every open town).
- `my bids` shows live bids; `outbid` shows bids you've lost.
- Fair-bidding rules: 50-cent steps; taking over someone's #1 costs double their rate (min $1).

**Why it matters for marketers:** This is a revenue stream. Pitch it to businesses who want more visibility.

**Important:** A bid is a one-time payment. The winner holds #1 indefinitely — it does NOT expire monthly. They stay on top until someone outbids them or an admin resets the auction. (Admins can reset a scope with "reset_scope" to restart the auction from $0.10.)

### Image prompt
> Generate an illustration of a search results list where the top item has a gold "🏆 #1" badge, with a small bid price tag "$2/day" next to it. Below are regular results. Green/white, flat style. Aspect ratio 16:9.

---

## 8. Payments and verification

- Charging can be turned on or off by admins (Pricing & activation).
- When on, owners pay a plan before their listing goes live.
- Admins verify businesses: `verify 2` grants 30 days by default (creates an active subscription with automatic reminders/expiry).
- `verify 2 90` sets a custom day-grant.
- A verify grant is free time (recorded as a trial, not a paid subscription).
- The 90-day free trial can be started with `trial <business name>`.
- When a grant lapses, the cron hides the listing and pings the owner to renew.

**Payment methods:** EcoCash via Paynow gateway. Confirmations are automatic.

**Freemium period:** While we are still in the freemium period, admins can extend every business listing by 30 or 90 days in one click from Admin → Subscriptions → "Extend ALL listings". Use this to keep businesses live while we work out when to start charging.

### Image prompt
> Generate a timeline showing: "Verified → 30-day grant → reminders at 7 days and 3 days → expiry → renewal prompt". Horizontal timeline with icons, green/white. Aspect ratio 16:9.

---

## 9. The owner portal

Owners log in at the web portal to:
- See their listing details and status.
- Read bot conversations with customers (premium feature).
- Manage orders, quotes, and channel posts.
- View analytics, billing, mini-site, and ranking.

**Important:** The portal only reads bot conversations — never the owner's private WhatsApp chats. Original transcripts are never rewritten.

### Image prompt
> Generate a simple web dashboard mockup showing tabs: Overview, Conversations, Analytics, Billing, Mini-site, Ranking. Clean, light, green accent. Aspect ratio 16:9.

---

## 10. The admin dashboard (web)

Admins log in at `/admin` with a shared password. The dashboard has tabs:

- **Overview:** Statistics, Analytics, AI Usage, AI Controls
- **Directory:** Listings, Verifications, Categories, Areas, Requests, Addresses, Banners, Rankings & Bids
- **Conversations:** Chats, Harvest Data, Transcripts, Handovers
- **Revenue:** Payment Events, Subscriptions
- **People:** Accounts, Team Contributions, Organizations, Name Contests, Needs & Digest
- **System:** Settings, Help & Support

A floating "Live activity" panel shows real-time site events (views, searches, clicks).

### Image prompt
> Generate a simplified admin dashboard screenshot mockup with a left sidebar listing tabs grouped into sections (Overview, Directory, Conversations, Revenue, People, System) and a main content area. Green/white, flat. Aspect ratio 16:9.

---

## 11. Common issues and how to resolve them

### Issue: Business not showing in search
- **Cause:** Not verified, or grant expired.
- **Resolve:** Admin runs `pending` to find it, then `verify <number>` or `verify <name>`. Check the Subscriptions tab for expired listings.

### Issue: Category/city request stuck
- **Cause:** Owner used wording that didn't match an existing category/city.
- **Resolve:** Admin runs `requests`, then `approve req <n>`, or `connect req <n> <existing category>`, or `reject req <n>`.

### Issue: Owner didn't get welcome message
- **Cause:** Meta blocked delivery (outside 24h window) or wrong number.
- **Resolve:** Ask owner to send "hi" to the bot to open the 24h window, then admin runs `welcome <business name>`.

### Issue: Payment not confirming
- **Cause:** EcoCash/Paynow delay or wrong reference.
- **Resolve:** Check Payment Events tab. If stuck, ask owner to retry `pay`. Escalate to admin if repeated.

### Issue: Need not closing / quotes still relaying
- **Resolve:** Admin runs `close RQ-<id>`.

### Issue: Broadcast not sending
- **Cause:** Audience outside 24h window, or capped at 1000.
- **Resolve:** Check `casts` for status. Segments can only narrow, never widen, the 24h window.

### Issue: Listing expired
- **Resolve:** Owner renews via `pay` or admin grants more days.

### Issue: Wrong number / duplicate listing
- **Resolve:** Admin checks Listings tab; unverify if needed; contact support for data fixes.

### Image prompt
> Generate a troubleshooting flowchart: "Problem reported" → "Check type (listing/search/payment/need)" → "Apply fix command" → "Confirm resolved" → "Escalate if still broken". Rounded boxes, green arrows, white background. Aspect ratio 16:9.

---

## 12. Escalation matrix

| Level | Who | Handles | Escalate to |
|---|---|---|---|
| L1 | Marketer (you) | First-line questions, explaining features, helping owners register, basic how-to | L2 admin |
| L2 | Admin (allowlisted) | Approvals, verification, requests, broadcasts, pricing, settings | L3 owner |
| L3 | System owner | Code changes, deployments, DB fixes, security, payment gateway issues | — |

**Escalate immediately (do not wait) if:**
- A payment is charged but listing not activated.
- Personal data is exposed or a number is wrong.
- The bot is down or not responding.
- A broadcast went to the wrong audience.
- Suspected abuse or fraud.

**How to escalate:** Message the admin WhatsApp number with: what happened, who is affected (phone/business), when it started, and what you already tried.

### Image prompt
> Generate a three-tier pyramid: bottom tier "L1 Marketer (first-line)", middle "L2 Admin (approvals & fixes)", top "L3 Owner (code & infra)". Arrows pointing upward labeled "escalate". Green/white, flat. Aspect ratio 16:9.

---

## 13. Glossary

- **RQ id** — A unique id for a buyer need (e.g., RQ-7181).
- **Verified** — A business approved by an admin and live in the directory.
- **Grant** — Free days given to a listing (default 30).
- **Trial** — A 90-day free trial.
- **Cast** — A broadcast message to many users.
- **Channel** — The WhatsApp channel for announcements.
- **Need** — A buyer's request for quotes.
- **Quote** — A supplier's offer against a need.
- **Bid** — Payment for the #1 spot in a category+town.
- **Agent** — Someone who registers businesses on behalf of owners.
- **Portal** — The owner web dashboard.
- **Harvest** — Turning real bot conversations into training examples.

---

## 14. Quick reference: the most useful commands

| You want to… | Command |
|---|---|
| See unverified businesses | `pending` |
| Verify a business | `verify 2` or `verify Business Name` |
| See category/city requests | `requests` |
| Approve a request | `approve req 3` |
| Connect to existing category | `connect req 3 Hardware` |
| Re-send welcome | `welcome Business Name` |
| Start a 90-day trial | `trial Business Name` |
| See open needs | `needs` |
| Close a need | `close RQ-7181` |
| See bids | `my bids` |
| Send a broadcast | `cast your message` |
| Get a report | `digest` |
| See weekly stats | `stats` |

For the full list, see `commands.md`.

### Image prompt
> Generate a "quick reference card" graphic: a dark green rounded card with white text listing 6-8 command → action pairs in two columns, with a small WhatsApp icon. Clean, poster style. Aspect ratio 9:16 (portrait).

## 17. How the bot understands people (natural language)

People do not follow instructions. They talk to the bot like ChatGPT. The bot is
built to cope with that, and you should expect (and not be surprised by) these
behaviours:

- **Free text is a search.** Anything that is not a known command (help, register,
bid, cancel, menu, paid, …) is treated as a search: "plumber harare", "bread
chinhoyi", "chingwa mazhanje", "muriwo", "mukaka matanyera" (plumber). The bot
expands the words with AI and matches against business names, categories, bios
and shelf items. Shona/Ndebele words work when a business used them in its name
or description; encourage businesses to include local words in their bio.
- **Numbers are choices.** When results show, replying `1`, `2`, `3` opens that
business. `back` goes back.
- **Mid-flow changes are detected.** If someone is in the middle of registering
and suddenly asks "plumber harare", the bot notices the intent change and
switches to search instead of forcing the old flow.
- **cancel means cancel.** At any point in a flow, `cancel` (or quit/stop) aborts
that flow and returns to idle. If nothing is in progress, the bot says so and
offers help — it does NOT search the word "cancel".
- **Mixed-language / mistyped input.** The bot reads context and key words; small
typos and Shona/English mixes are tolerated. It will not be perfect — escalate
repeated failures to L3 with the transcript.

### Image prompt
> Generate an infographic: a chat bubble with a messy human message ("ndiri kutsvaga anogadzira ma cake muharare ndine 20 usd") on the left and a clean WA Directory result card on the right, arrow between them, green/white, friendly. Aspect ratio 16:9.

## 18. Common terms you will see

- **RQ-7181** — a buyer's "need" (request for quote) id. Buyers post needs like
"50 bags cement harare $40-60"; the bot creates an RQ-xxxx id and relays up to 5
supplier quotes to the buyer. Suppliers quote by replying `RQ-7181 $45`. The
id is only for matching quotes to that buyer's need.
- **"post RQ-7181"** — appears when a need is posted or re-posted; it means the
need with that id is live and collecting quotes. Nothing to action unless a
supplier is quoting.
- **world wide / worldwide / nationwide** — when a seller says their business is
"world wide", the bot treats it as nationwide (no single city). Encourage sellers
to pick a real city when they actually serve one; "world wide" is only for
truly remote/online services.
- **Phone rules** — WhatsApp numbers must be mobile numbers (Econet/NetOne/Telecel,
077/078/073/071). Landlines (024, 029, …) are only allowed as "voice/call"
numbers. The bot takes the WhatsApp number from the number that is registering,
unless an admin/agent is registering someone else or the owner shows a different
number on a card.
- **Bulk extend (freemium)** — during the freemium period, admins can extend
EVERY listing by 30 or 90 days in one click (Admin → Subscriptions → "Extend
ALL listings").

### Image prompt
> Generate a glossary card: a clean white card with green header "WA Directory terms", listing RQ-xxxx, cancel, worldwide, phone rules as small icon+label rows. Aspect ratio 4:3.

---

**End of guide.** For questions, contact your admin. For system bugs, escalate to L3.
