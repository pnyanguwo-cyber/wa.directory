# Chatbot messages catalog

Generated reference of every WhatsApp message the bot sends, grouped by module.

## lib/admin-verify.ts

### Message 1

```
${SITE_URL}/business/${slug}
```

### Message 2

```
${SITE_URL}/business/${slug}
```

### Message 3

```
⚠️ Go-live message could not reach *${biz.name}* (+${digitsOnly(biz.phone)}).
```

## lib/bid-activation.ts

### Message 1

```
Your business is the top result for *${bid.category}*${bid.city ?
```

### Message 2

```
Your #1 spot for *${bid.category}*${bid.city ?
```

### Message 3

```
Business: *${business?.name || 'Unknown'}*
```

## lib/bot-bidding.ts

### Message 1

```
register
```

### Message 2

```
Category "${category}" not found on your listing. Your categories: ${categories.join(', ')}
```

### Message 3

```
Category "${category}" not found on your listing. Your categories: ${categories.join(', ')}
```

### Message 4

```
You can only bid in your listing's city (${business.city}).
```

### Message 5

```
Category "${category}" not found on your listing.
```

### Message 6

```
Category "${category}" not found on your listing.
```

### Message 7

```
Locals hold #1 in every town for *${category}*, so there is nothing to bid on right now. Check back later.
```

### Message 8

```
scope
```

### Message 9

```
scope
```

### Message 10

```
scope
```

### Message 11

```
scope
```

### Message 12

```
*Bid for #1: ${category}* ${city ?
```

### Message 13

```
Takeover of *${category}* in ${city} costs 2× the local's fee ($${currentFee.toFixed(2)}) = *$${scope.min.toFixed(2)}* minimum.
```

### Message 14

```
Takeover of *${category}* in ${city} costs 2× the local's fee ($${currentFee.toFixed(2)}) = *$${scope.min.toFixed(2)}* minimum.
```

### Message 15

```
Online payments are not enabled yet. Your bid of $${amount.toFixed(2)} for *${category}* ${city ?
```

### Message 16

```
*Confirm Bid* ✅
```

### Message 17

```
confirm <amount> <phone> <category> [in <city> | nationwide]
```

### Message 18

```
Category "${category}" not found on your listing. Your categories: ${(business.category || []).join(', ')}
```

### Message 19

```
Category "${category}" not found on your listing. Your categories: ${(business.category || []).join(', ')}
```

### Message 20

```
Category "${category}" not found on your listing. Your categories: ${(business.category || []).join(', ')}
```

### Message 21

```
Category "${category}" not found on your listing. Your categories: ${(business.category || []).join(', ')}
```

### Message 22

```
Category "${category}" not found on your listing. Your categories: ${(business.category || []).join(', ')}
```

### Message 23

```
You can only bid in your listing's city (${business.city}).
```

### Message 24

```
Bid must be at least $${scope.min.toFixed(2)} for *${category}* ${city ?
```

### Message 25

```
Bid must be at least $${scope.min.toFixed(2)} for *${category}* ${city ?
```

### Message 26

```
BID-${bidId}
```

### Message 27

```
BID-${bidId}
```

### Message 28

```
Could not start EcoCash payment: ${init.error || 'Unknown error'}
```

### Message 29

```
EcoCash prompt sent to +${payerClean}. Enter your PIN to confirm the bid of $${amount.toFixed(2)} for *${category}*${city ?
```

### Message 30

```
*Your Bids*
Business: *${business.name}* (${business.business_id})

No bids yet. Type \`bid\` to start.
```

### Message 31

```
*Your Bids*
Business: *${business.name}* (${business.business_id})

No bids yet. Type \`bid\` to start.
```

### Message 32

```
*Your Bids*
Business: *${business.name}* (${business.business_id})

No bids yet. Type \`bid\` to start.
```

### Message 33

```
*Outbid Requirements* 🎯
Business: *${business.name}*
```

### Message 34

```
*Outbid Requirements* 🎯
Business: *${business.name}*
```

### Message 35

```
*Outbid Requirements* 🎯
Business: *${business.name}*
```

### Message 36

```
*${cat}* in ${city}
```

## lib/bot-help.ts

### Message 1

```
👋 How can we help you?

Choose what you need assistance with.

[🔎 Find a business]
[🏪 Manage my business]
[💳 Payments & subscriptions]
[❓ Something else]${supportFooter}
```

### Message 2

```
🔎 Finding businesses

How do I find a business?

Tell us what you're looking for and your location.

Example: Solar installers in Harare

How do I contact a business?

Open a listing and choose WhatsApp, Call or Directions.

How do I view business details?

Select a business from the search results to view its information.

[Search for a business]
[Back to help]${supportFooter}
```

### Message 3

```
🏪 Manage your business

We found your registered business:
*${business.name}*

What would you like to do?

[View my listing]
[Edit my business]
[Listing verification]
[Subscription status]
[Register another business]
[Back to help]${supportFooter}
```

### Message 4

```
💳 Payments & subscriptions

What do you need help with?

[View subscription packages]
[How do I pay?]
[Payment not received]
[My listing is not active]
[Renew my subscription]
[Back to help]${supportFooter}
```

### Message 5

```
💰 Subscription packages

Current packages:

${packagesList}

Payment method:
EcoCash Push ONLY.

[Back to payments]${supportFooter}
```

### Message 6

```
📱 How do I pay?

1. Your business listing must first pass verification.
2. Choose a subscription package.
3. Enter the EcoCash number that should receive the payment prompt.
4. Enter your EcoCash PIN on your phone.
5. Your listing activates automatically after payment is confirmed.

Payment must be confirmed by the actual payment callback.
Never activate a listing simply because a user says they have paid.

[Back to payments]${supportFooter}
```

### Message 7

```
📲 Payment not received?

Your payment may still be processing.

Please check whether you received an EcoCash payment prompt.

If money was deducted but your listing has not activated,
contact our support team with your payment reference.

[Check payment status]
[Back to payments]${supportFooter}
```

### Message 8

```
🏪 My listing is not active

Possible reasons:
• Business needs admin verification
• Payment has not been completed
• Subscription has expired

What to do:
• Check your subscription status: type \`paid\`
• If not verified, contact an admin
• If payment sent, wait for EcoCash confirmation

[Check subscription status]
[Back to payments]${supportFooter}
```

### Message 9

```
🔄 Renew my subscription

Your subscription can be renewed through the portal or by contacting support.

To renew:
1. Log into your business portal
2. Go to Billing → Renew Subscription
3. Or reply with your request

Packages available:
${Object.entries(PLAN_CONFIG).map(([, plan]) =>
```

### Message 10

```
❓ Other assistance

What do you need help with?

Tell us briefly what happened and we'll try to assist.

[Contact human support]
[Back to help]${supportFooter}
```

### Message 11

```
${business.name}
Category: ${business.category?.join(', ') || 'N/A'}
Location: ${business.city || 'N/A'}

[Edit my business]
[Back to help]
```

### Message 12

```
${business.name}
Category: ${business.category?.join(', ') || 'N/A'}
Location: ${business.city || 'N/A'}

[Edit my business]
[Back to help]
```

### Message 13

```
Unknown option: ${action}. [Back to help]
```

### Message 14

```
👋 How can we help you?
```

## lib/bot-products.ts

### Message 1

```
*${business.name}* is not verified yet, so products cannot be added. An admin must approve your listing first.
```

### Message 2

```
*${business.name}* is not verified yet, so products cannot be added. An admin must approve your listing first.
```

### Message 3

```
add <name> <price>
```

### Message 4

```
add bread $2
```

### Message 5

```
Could not add product: ${validation.error}
```

### Message 6

```
Price: ${data.currency_code || 'USD'} ${Number(data.price).toFixed(2)}
```

### Message 7

```
✅ *${data.name}* added to your shop (no photo).
${priceLine}

It now appears on your website and in search. Add a photo later from the portal if you want.
```

## lib/bot-registration.ts

### Message 1

```
📝 Continuing your registration.

${getPromptForField(
            (context.missing || [])[context.currentMissingIndex || 0] || 'business_name'
          )}

(Type *cancel* at any time to abort)
```

### Message 2

```
📝 *Manual Registration (1/${REQUIRED_FIELDS.length})*

${getPromptForField(first)}

(Type *cancel* at any time to abort)
```

### Message 3

```
📝 *Manual Registration (1/${REQUIRED_FIELDS.length})*

${getPromptForField(first)}

(Type *cancel* at any time to abort)
```

### Message 4

```
📷 Send the picture now as a photo in this chat.

It can be a business card, flyer, banner, advert, menu or poster. Type *skip* instead to enter details manually.
```

### Message 5

```
✏️ To change a detail, reply with:
\`edit Field: New Value\`

Example: \`edit City: Bulawayo\`

Then type *proceed*.
```

### Message 6

```
✅ Updated *${FIELD_LABELS[key as RequiredField] || key}* to: ${fieldValue}

Type *proceed* when ready, or keep editing with \`edit Field: New Value\`.
```

### Message 7

```
Type *proceed* to review your listing, or edit a field with \`edit Field: New Value\`.
```

### Message 8

```
Type *publish* to submit your listing, or \`edit Field: Value\` to make changes.
```

### Message 9

```
🔍 Reading your business material with AI... Please give us a moment.
```

### Message 10

```
All required information found.
```

### Message 11

```
⚠️ An error occurred while processing your image. Please try again or enter details manually.
```

### Message 12

```
✅ Saved.

${getPromptForField(missing[nextIndex])}

(${nextIndex + 1}/${missing.length})
```

### Message 13

```
📞 *Calls number*
```

### Message 14

```
🏪 *Your listing — Ready to submit*
```

### Message 15

```
⏳ Your listing is already being submitted. Please wait a moment.
```

### Message 16

```
ℹ️ *A listing with these details already exists.*
```

### Message 17

```
❌ Error creating listing: ${result.error}

Please type *publish* to try again or *cancel*.
```

## lib/casts.ts

### Message 1

```
${row.segment}${row.filter ?
```

### Message 2

```
${r.segment}${r.filter ?
```

## lib/chat-server.ts

### Message 1

```
biz:${businessId}
```

## lib/listing-activation.ts

### Message 1

```
Payment confirmed — ${planLabel}
```

### Message 2

```
263${payerPhone.slice(1)}
```

### Message 3

```
${business?.name || 'The listing'} is paid and active until ${expiresAt.toISOString().slice(0, 10)}.
```

## lib/listing-create.ts

### Message 1

```
Name: ${name.trim()}
```

### Message 2

```
✅ *LISTING RECEIVED: ${name.trim()}*
```

### Message 3

```
✅ *LISTING RECEIVED: ${name.trim()}*
```

## lib/orders.ts

### Message 1

```
🧺 *New order on WA Directory*
```

### Message 2

```
🧺 *New order on WA Directory*
```

## lib/registration-routing.ts

### Message 1

```
+${number}
```

### Message 2

```
+${actor}
```

## lib/support-handover.ts

### Message 1

```
Listing: *${business.name}*${business.username ?
```

### Message 2

```
🙋 *Handover: ${handoverReasonLabel(reason)}*
```

## lib/whatsapp-flows.ts

### Message 1

```
🎉 *Listing Submitted via WhatsApp Flow!*

Your listing for *${result.name}* is received and pending admin review.
Business ID: ${result.businessId}
Username: @${result.username}

We will notify you as soon as your listing is verified.
```

### Message 2

```
🏪 *Register Your Business*

Let's get your business listed!

Have a business card, flyer, banner or advert?

Send us a picture and our AI will extract the business information it can identify.

You can also skip and enter your details manually.
```

## app/api/account/forgot/route.ts

### Message 1

```
${SITE_URL}/account-setup?token=${token}
```

### Message 2

```
Your one-time code is: *${otp}*
```

## app/api/admin/accounts/route.ts

### Message 1

```
New password: ${new_password}
```

## app/api/admin/add/route.ts

### Message 1

```
+${ownerDigits}
```

## app/api/admin/delete/route.ts

### Message 1

```
🗑️ *LISTING REMOVED: ${b.name}*
```

## app/api/admin/feature-requests/route.ts

### Message 1

```
Hi! We couldn't approve *"${req.name}"* as your ${typeLabel}.
```

### Message 2

```
✅ Thanks! We've filed *${req.name}* under the existing *${result.name}* category, so buyers searching either word will find you.

Your listing: ${profileUrl}
```

## app/api/admin/name-contests/route.ts

### Message 1

```
Your claim for @${contest.contested_username} has been approved.
```

### Message 2

```
Your claim for @${contest.contested_username} was not approved.
```

## app/api/admin/rankings/route.ts

### Message 1

```
Your business is now in the top 3 for *${spot.category}*${spot.city ?
```

### Message 2

```
The ranking auction for *${category}*${cityKey ?
```

## app/api/admin/subscriptions/route.ts

### Message 1

```
Enjoy full statistics, conversations, bidding and competitor insights until ${expiresAt.toISOString().slice(0, 10)}.
```

### Message 2

```
Your business *${business.name}* is now live on WA Directory!
```

### Message 3

```
Your ${existing.tier} package is active until ${expiresAt.toISOString().slice(0, 10)}.
```

## app/api/cron/daily/route.ts

### Message 1

```
Your #${s.position} spot for *${s.category}*${s.city ?
```

### Message 2

```
Your subscription ends on ${s.expires_at ? s.expires_at.slice(0, 10) : 'soon'}.
```

### Message 3

```
${biz.name} (@${biz.username || 'N/A'}) expires in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}.
```

### Message 4

```
${biz.name} (@${biz.username || 'N/A'}) expires in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}.
```

### Message 5

```
${biz.name} (@${biz.username || 'N/A'}) will be hidden from search results.
```

### Message 6

```
${biz.name} (@${biz.username || 'N/A'}) will be hidden from search results.
```

### Message 7

```
${biz.name} (@${biz.username || 'N/A'}) expired ${daysExpired} day${daysExpired !== 1 ? 's' : ''} ago.
```

### Message 8

```
${biz.name} (@${biz.username || 'N/A'}) expired ${daysExpired} day${daysExpired !== 1 ? 's' : ''} ago.
```

### Message 9

```
${biz.name} (@${biz.username || 'N/A'}) is no longer visible in the directory.
```

### Message 10

```
${biz.name} (@${biz.username || 'N/A'}) is no longer visible in the directory.
```

### Message 11

```
⏳ *Trial Expiring in 7 Days*

Your 90-day free trial expires on ${trial.trial_expires_at?.slice(0, 10)}.

To continue your listing:
• Visit ${SITE_URL}/pay?business_id=${biz.business_id}
• Or reply *renew* to see subscription options

Your listing will become inactive after the trial ends.
```

### Message 12

```
⚠️ *Trial Ends in 3 Days*

Your 90-day free trial expires on ${trial.trial_expires_at?.slice(0, 10)}.

Time to choose:
• Reply *renew* for subscription options
• Or visit ${SITE_URL}/pay?business_id=${biz.business_id}

Your listing will become inactive after the trial ends.
```

### Message 13

```
⏰ *Your Free Trial Has Expired*

Your 90-day trial ended on ${trial.trial_expires_at?.slice(0, 10)}.

Your listing is no longer visible in the directory.

To go live again:
• Visit ${SITE_URL}/pay?business_id=${biz.business_id}
• Or reply *renew* to choose a plan

${formatUsd(PLAN_CONFIG['1m'].price)}/month — 1 Month
${formatUsd(PLAN_CONFIG['6m'].price)} — 6 Months (most popular, save ${formatUsd(PLAN_CONFIG['1m'].price * 6 - PLAN_CONFIG['6m'].price)})
${formatUsd(PLAN_CONFIG['12m'].price)} — 12 Months (save ${formatUsd(PLAN_CONFIG['1m'].price * 12 - PLAN_CONFIG['12m'].price)})

Contact support if you need help.
```

## app/api/cron/trial-reminders/route.ts

### Message 1

```
⏳ *Trial Expiring in 7 Days*

Your 90-day free trial expires on ${trial.trial_expires_at?.slice(0, 10)}.

To continue your listing:
• Reply *renew* for subscription options
• Or visit ${SITE_URL}/pay?business_id=${business.business_id}

Your listing will become inactive after the trial ends.
```

### Message 2

```
⚠️ *Trial Expiring in 3 Days*

Your 90-day free trial expires on ${trial.trial_expires_at?.slice(0, 10)}.

⚡ Time to act now!
• Reply *renew* for subscription options
• Or visit ${SITE_URL}/pay?business_id=${business.business_id}

Your listing will become inactive after the trial ends.
```

### Message 3

```
⏰ *Trial Expired*

Your 90-day free trial ended on ${trial.trial_expires_at?.slice(0, 10)}.

To reactivate your listing:
• Visit ${SITE_URL}/pay?business_id=${business.business_id}
• Choose your subscription plan (${formatUsd(PLAN_CONFIG['1m'].price)}/month, ${formatUsd(PLAN_CONFIG['6m'].price)}/6mo, ${formatUsd(PLAN_CONFIG['12m'].price)}/year)

Contact support if you need assistance.
```

## app/api/name-contest/route.ts

### Message 1

```
Contestant: ${contestant_name.trim()} (${contestant_phone.trim()})
```

## app/api/pay/simulate/route.ts

### Message 1

```
Enjoy full statistics, conversations, bidding and competitor insights until ${expiresAt.toISOString().slice(0, 10)}.
```

## app/api/portal/billing/activate-trial/route.ts

### Message 1

```
Your business listing is now live on WA Directory!
```

## app/api/portal/billing/renew-listing/route.ts

### Message 1

```
Business: ${business.name}
```

## app/api/portal/billing/upgrade/route.ts

### Message 1

```
Business: *${business.name}*
```

## app/api/portal/branches/route.ts

### Message 1

```
🏢 *BRANCH INVITE: ${actor.orgName}*
```

### Message 2

```
🏢 *BRANCH INVITE (re-sent): ${actor.orgName}*
```

## app/api/portal/businesses/bulk-delete/route.ts

### Message 1

```
🗑️ *LISTING REMOVED: ${b.name}*
```

## app/api/portal/ranking/route.ts

### Message 1

```
Business: *${business?.name || 'Unknown'}*
```

## app/api/webhook/route.ts

### Message 1

```
${biz?.name || hit.businessName} · +${hit.phone}
```

### Message 2

```
To confirm your bid of $${amount.toFixed(2)} (one-time), reply with:
\`confirm ${amount.toFixed(2)} <your-ecocash-phone> <category> [in <city> | nationwide]\`

Example: \`confirm ${amount.toFixed(2)} 0771234567 plumbing in Harare\`
```

### Message 3

```
To confirm your bid of $${amount.toFixed(2)} (one-time), reply with:
\`confirm ${amount.toFixed(2)} <your-ecocash-phone> <category> [in <city> | nationwide]\`

Example: \`confirm ${amount.toFixed(2)} 0771234567 plumbing in Harare\`
```

### Message 4

```
Type the amount, then confirm in this format:
\`confirm <amount> <ecocash-number> ${category}${city ?
```

### Message 5

```
register
```

### Message 6

```
register
```

### Message 7

```
*Your Ranking Status* 📊
Business: *${business.name}* (${business.business_id})
```

### Message 8

```
✅ *Package Selected: ${plan.label} — USD ${formatUsd(plan.price)}*
```

### Message 9

```
✅ *Package Selected: ${plan.label} — USD ${formatUsd(plan.price)}*
```

### Message 10

```
❌ ${result.error || 'Could not activate the trial.'}
```

### Message 11

```
❌ ${result.error || 'Could not activate the trial.'}
```

### Message 12

```
🎉 *${TRIAL_PLAN_LABEL} activated!*
```

### Message 13

```
Reply with:
```

### Message 14

```
Your 90-day free trial is active until *${context.trialExpiresAt?.slice(0, 10) || 'TBD'}*.
```

### Message 15

```
⏳ *Trial Expiring Soon*
```

### Message 16

```
⏰ *Trial Expired*
```

### Message 17

```
🤖 *WA Directory Help*
```

### Message 18

```
📊 *Subscription Status*
```

### Message 19

```
LISTING-${businessId}-${Date.now()}
```

### Message 20

```
LISTING-${businessId}-${Date.now()}
```

### Message 21

```
LISTING-${businessId}-${Date.now()}
```

### Message 22

```
LISTING-${businessId}-${Date.now()}
```

### Message 23

```
LISTING-${businessId}-${Date.now()}
```

### Message 24

```
LISTING-${subscriptionId}
```

### Message 25

```
LISTING-${subscriptionId}
```

### Message 26

```
❌ *Payment Initiation Failed*

${result.error || 'Could not start EcoCash payment. Please try again.'}
```

### Message 27

```
✅ *EcoCash Payment Initiated*
```

### Message 28

```
⏳ *Payment Still Pending*
```

### Message 29

```
⏳ Your payment is still processing. Please wait for the EcoCash confirmation SMS.
```

### Message 30

```
🔄 *Resubmit Your Listing*
```

### Message 31

```
❌ *Listing Rejected*
```

### Message 32

```
ok
```

### Message 33

```
❌ *Listing Not Approved*
```

