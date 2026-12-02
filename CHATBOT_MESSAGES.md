# Chatbot messages catalog

Full source of every WhatsApp send call, grouped by module, for review.

## lib/admin-verify.ts (4 calls)

### Call 1

```ts
sendWhatsAppMessage(to, details)
```

### Call 2

```ts
sendWhatsAppTemplate(
        to,
        process.env.WHATSAPP_TEMPLATE_APPROVED || 'you_are_live',
        [biz.name, `${SITE_URL}/business/${slug}`]
      )
```

### Call 3

```ts
sendWhatsAppMessage(
            '+' + admin,
            [
              `⚠️ Go-live message could not reach *${biz.name}* (+${digitsOnly(biz.phone)}).`,
              'Meta blocked free-form text (24h window closed) and the approved template is not configured.',
              'Ask them to send *hi* to the bot, then run *welcome ' + biz.name + '* to resend these details:',
              '',
              details,
            ].join('\n')
          )
```

### Call 4

```ts
sendWhatsAppMessage(to, renderChannelPitch(chLink))
```

## lib/bid-activation.ts (3 calls)

### Call 1

```ts
sendWhatsAppMessage(
      business.phone,
      [
        '🎉 *You are now #1!*',
        '',
        `Your business is the top result for *${bid.category}*${bid.city ? ` in ${bid.city}` : ''}.`,
        `One-time fee paid: $${Number(bid.amount).toFixed(2)} — you hold #1 until someone outbids you.`,
        '',
        'Manage it anytime in your portal.',
      ].join('\n')
    )
```

### Call 2

```ts
sendWhatsAppMessage(
        oldBusiness.phone,
        [
          '📉 *You\'ve been outbid*',
          '',
          `Your #1 spot for *${bid.category}*${bid.city ? ` in ${bid.city}` : ''} was taken over.`,
          `Your previous fee: $${Number(oldHolder.monthly_fee).toFixed(2)}`,
          `New #1 fee: $${Number(bid.amount).toFixed(2)}`,
          '',
          'Type `bid` to place a new bid and reclaim the top spot.',
        ].join('\n')
      )
```

### Call 3

```ts
sendWhatsAppMessage(
    admin,
    [
      '💳 *BID PAID — #1 TAKEN OVER*',
      '',
      `Business: *${business?.name || 'Unknown'}*`,
      `Bid: $${Number(bid.amount).toFixed(2)}`,
      `Paynow ref: ${bid.paynow_reference || 'n/a'}`,
      'EcoCash confirmed automatically via Paynow.',
      '',
      `Review: ${SITE_URL}/admin`,
    ].join('\n')
  )
```

## lib/bot-bidding.ts (37 calls)

### Call 1

```ts
sendWhatsAppMessage(phone, 'No business found for this WhatsApp number. Register first with `register`.')
```

### Call 2

```ts
sendWhatsAppMessage(phone, 'Your listing has no categories. Add categories via the portal to bid.')
```

### Call 3

```ts
sendWhatsAppMessage(phone, `Category "${category}" not found on your listing. Your categories: ${categories.join(', ')}`)
```

### Call 4

```ts
sendWhatsAppMessage(phone, `You can only bid in your listing's city (${business.city}).`)
```

### Call 5

```ts
sendWhatsAppMessage(phone, 'No business found for this WhatsApp number.')
```

### Call 6

```ts
sendWhatsAppMessage(phone, `Category "${category}" not found on your listing.`)
```

### Call 7

```ts
sendWhatsAppMessage(
        phone,
        `Locals hold #1 in every town for *${category}*, so there is nothing to bid on right now. Check back later.`
      )
```

### Call 8

```ts
sendWhatsAppMessage(phone, 'Business not found.')
```

### Call 9

```ts
sendWhatsAppMessage(phone, scope.reason)
```

### Call 10

```ts
sendWhatsAppMessage(phone, 'Business not found.')
```

### Call 11

```ts
sendWhatsAppMessage(phone, scope.reason)
```

### Call 12

```ts
sendWhatsAppMessage(phone, resolved.reason)
```

### Call 13

```ts
sendWhatsAppMessage(phone, scope.reason)
```

### Call 14

```ts
sendWhatsAppMessage(
      phone,
      scope.mode === 'takeover'
        ? `Takeover of *${category}* in ${city} costs 2× the local's fee ($${currentFee.toFixed(2)}) = *$${scope.min.toFixed(2)}* minimum.`
        : scope.mode === 'nationwide'
          ? `The nationwide slot costs $${NATIONWIDE_TOWN_FEE.toFixed(2)} per open town — right now that is *$${scope.min.toFixed(2)}* minimum (${scope.towns} open towns).`
          : `Your bid of $${amount.toFixed(2)} is below the minimum of $${scope.min.toFixed(2)}. You must beat the current #1 by at least $${MIN_BID_GAP.toFixed(2)}.`
    )
```

### Call 15

```ts
sendWhatsAppMessage(
      phone,
      `Online payments are not enabled yet. Your bid of $${amount.toFixed(2)} for *${category}* ${city ? `in ${city}` : ''} has been recorded. An admin will contact you to confirm payment.`
    )
```

### Call 16

```ts
sendWhatsAppMessage(
    phone,
    `*Confirm Bid* ✅\n\n` +
    `Category: *${category}*\n` +
    `Location: ${city || 'Nationwide'}\n` +
    `Bid amount: *$${amount.toFixed(2)}* (one-time payment)\n` +
    `${beatsLine}\n\n` +
    `To pay, reply with your EcoCash number in this format:\n` +
    `\`confirm ${amount.toFixed(2)} <ecocash-number> ${scopeToken}\`\n` +
    `Example: \`confirm ${amount.toFixed(2)} 0771234567 ${scopeToken}\`\n` +
    `You'll receive a PIN prompt on that number — approve it to confirm your bid.`
  )
```

### Call 17

```ts
sendWhatsAppMessage(phone, 'Usage: `confirm <amount> <phone> <category> [in <city> | nationwide]` (e.g. `confirm 1.50 0771234567 plumbing in Harare`)')
```

### Call 18

```ts
sendWhatsAppMessage(phone, 'Invalid amount.')
```

### Call 19

```ts
sendWhatsAppMessage(phone, 'Invalid EcoCash phone number.')
```

### Call 20

```ts
sendWhatsAppMessage(phone, 'Business not found.')
```

### Call 21

```ts
sendWhatsAppMessage(phone, 'No categories on your listing.')
```

### Call 22

```ts
sendWhatsAppMessage(phone, `Category "${category}" not found on your listing. Your categories: ${(business.category || []).join(', ')}`)
```

### Call 23

```ts
sendWhatsAppMessage(phone, `You can only bid in your listing's city (${business.city}).`)
```

### Call 24

```ts
sendWhatsAppMessage(phone, scope.reason)
```

### Call 25

```ts
sendWhatsAppMessage(phone, `Bid must be at least $${scope.min.toFixed(2)} for *${category}* ${city ? `in ${city}` : '(nationwide)'}.`)
```

### Call 26

```ts
sendWhatsAppMessage(phone, 'Failed to update bid. Please try again.')
```

### Call 27

```ts
sendWhatsAppMessage(phone, 'Failed to create bid. Please try again.')
```

### Call 28

```ts
sendWhatsAppMessage(phone, `Could not start EcoCash payment: ${init.error || 'Unknown error'}`)
```

### Call 29

```ts
sendWhatsAppMessage(phone, init.instructions || `EcoCash prompt sent to +${payerClean}. Enter your PIN to confirm the bid of $${amount.toFixed(2)} for *${category}*${city ? ` in ${city}` : ''}.`)
```

### Call 30

```ts
sendWhatsAppMessage(phone, 'Your bid will activate automatically once the payment is confirmed. You\'ll receive a confirmation here.')
```

### Call 31

```ts
sendWhatsAppMessage(phone, 'No business found for this WhatsApp number.')
```

### Call 32

```ts
sendWhatsAppMessage(phone, `*Your Bids*\nBusiness: *${business.name}* (${business.business_id})\n\nNo bids yet. Type \`bid\` to start.`)
```

### Call 33

```ts
sendWhatsAppMessage(phone, message)
```

### Call 34

```ts
sendWhatsAppMessage(phone, 'No business found for this WhatsApp number.')
```

### Call 35

```ts
sendWhatsAppMessage(phone, 'Your listing has no categories.')
```

### Call 36

```ts
sendWhatsAppMessage(phone, message)
```

### Call 37

```ts
sendWhatsAppMessage(phone, message)
```

## lib/bot-help.ts (14 calls)

### Call 1

```ts
sendWhatsAppMessage(
    phone,
    `👋 How can we help you?

Choose what you need assistance with.

[🔎 Find a business]
[🏪 Manage my business]
[💳 Payments & subscriptions]
[❓ Something else]${supportFooter}`
  )
```

### Call 2

```ts
sendWhatsAppMessage(
    phone,
    `🔎 Finding businesses

How do I find a business?

Tell us what you're looking for and your location.

Example: Solar installers in Harare

How do I contact a business?

Open a listing and choose WhatsApp, Call or Directions.

How do I view business details?

Select a business from the search results to view its information.

[Search for a business]
[Back to help]${supportFooter}`
  )
```

### Call 3

```ts
sendWhatsAppMessage(
      phone,
      `🏪 Manage your business

We found your registered business:
*${business.name}*

What would you like to do?

[View my listing]
[Edit my business]
[Listing verification]
[Subscription status]
[Register another business]
[Back to help]${supportFooter}`
    )
```

### Call 4

```ts
sendWhatsAppMessage(
    phone,
    `💳 Payments & subscriptions

What do you need help with?

[View subscription packages]
[How do I pay?]
[Payment not received]
[My listing is not active]
[Renew my subscription]
[Back to help]${supportFooter}`
  )
```

### Call 5

```ts
sendWhatsAppMessage(
    phone,
    `💰 Subscription packages

Current packages:

${packagesList}

Payment method:
EcoCash Push ONLY.

[Back to payments]${supportFooter}`
  )
```

### Call 6

```ts
sendWhatsAppMessage(
    phone,
    `📱 How do I pay?

1. Your business listing must first pass verification.
2. Choose a subscription package.
3. Enter the EcoCash number that should receive the payment prompt.
4. Enter your EcoCash PIN on your phone.
5. Your listing activates automatically after payment is confirmed.

Payment must be confirmed by the actual payment callback.
Never activate a listing simply because a user says they have paid.

[Back to payments]${supportFooter}`
  )
```

### Call 7

```ts
sendWhatsAppMessage(
    phone,
    `📲 Payment not received?

Your payment may still be processing.

Please check whether you received an EcoCash payment prompt.

If money was deducted but your listing has not activated,
contact our support team with your payment reference.

[Check payment status]
[Back to payments]${supportFooter}`
  )
```

### Call 8

```ts
sendWhatsAppMessage(
    phone,
    `🏪 My listing is not active

Possible reasons:
• Business needs admin verification
• Payment has not been completed
• Subscription has expired

What to do:
• Check your subscription status: type \`paid\`
• If not verified, contact an admin
• If payment sent, wait for EcoCash confirmation

[Check subscription status]
[Back to payments]${supportFooter}`
  )
```

### Call 9

```ts
sendWhatsAppMessage(
    phone,
    `🔄 Renew my subscription

Your subscription can be renewed through the portal or by contacting support.

To renew:
1. Log into your business portal
2. Go to Billing → Renew Subscription
3. Or reply with your request

Packages available:
${Object.entries(PLAN_CONFIG).map(([, plan]) => `- ${plan.label} — USD ${formatUsd(plan.price)}`).join('\n')}

[Back to payments]${supportFooter}`
  )
```

### Call 10

```ts
sendWhatsAppMessage(
    phone,
    `❓ Other assistance

What do you need help with?

Tell us briefly what happened and we'll try to assist.

[Contact human support]
[Back to help]${supportFooter}`
  )
```

### Call 11

```ts
sendWhatsAppMessage(phone, '🔎 How can I help you find?')
```

### Call 12

```ts
sendWhatsAppMessage(phone, `${business.name}
Category: ${business.category?.join(', ') || 'N/A'}
Location: ${business.city || 'N/A'}

[Edit my business]
[Back to help]`)
```

### Call 13

```ts
sendWhatsAppMessage(phone, `Unknown option: ${action}. [Back to help]`)
```

### Call 14

```ts
sendWhatsAppMessage(phone, 'Please choose an option from the menu. [Back to help]')
```

## lib/bot-products.ts (7 calls)

### Call 1

```ts
sendWhatsAppMessage(phone, 'No business found for this WhatsApp number. Register first with *register*.')
```

### Call 2

```ts
sendWhatsAppMessage(phone, `*${business.name}* is not verified yet, so products cannot be added. An admin must approve your listing first.`)
```

### Call 3

```ts
sendWhatsAppMessage(
      phone,
      '*Add a product (no photo needed)*\n\n' +
        'Format: `add <name> <price>`\n' +
        'Examples:\n' +
        '• `add bread $2`\n' +
        '• `add brown bread 2.50`\n' +
        '• `add cake` (saved as price on request)\n\n' +
        'To add with a photo instead, send the photo then reply/caption it with `name price`.'
    )
```

### Call 4

```ts
sendWhatsAppMessage(phone, 'Please include a product name. Example: `add bread $2`.')
```

### Call 5

```ts
sendWhatsAppMessage(phone, `Could not add product: ${validation.error}`)
```

### Call 6

```ts
sendWhatsAppMessage(phone, 'Sorry, I could not add that product right now. Please try again or add it from your portal.')
```

### Call 7

```ts
sendWhatsAppMessage(
    phone,
    `✅ *${data.name}* added to your shop (no photo).\n${priceLine}\n\nIt now appears on your website and in search. Add a photo later from the portal if you want.`
  )
```

## lib/bot-registration.ts (18 calls)

### Call 1

```ts
sendWhatsAppMessage(
          phone,
          `📝 Continuing your registration.\n\n${getPromptForField(
            (context.missing || [])[context.currentMissingIndex || 0] || 'business_name'
          )}\n\n(Type *cancel* at any time to abort)`
        )
```

### Call 2

```ts
sendWhatsAppMessage(phone, '❌ Registration cancelled. Type *register* whenever you are ready to start again.')
```

### Call 3

```ts
sendWhatsAppMessage(
        phone,
        `📝 *Manual Registration (1/${REQUIRED_FIELDS.length})*\n\n${getPromptForField(first)}\n\n(Type *cancel* at any time to abort)`
      )
```

### Call 4

```ts
sendWhatsAppMessage(
        phone,
        `📷 Send the picture now as a photo in this chat.\n\nIt can be a business card, flyer, banner, advert, menu or poster. Type *skip* instead to enter details manually.`
      )
```

### Call 5

```ts
sendWhatsAppMessage(
        phone,
        `✏️ To change a detail, reply with:\n\`edit Field: New Value\`\n\nExample: \`edit City: Bulawayo\`\n\nThen type *proceed*.`
      )
```

### Call 6

```ts
sendWhatsAppMessage(phone, `✅ Updated *${FIELD_LABELS[key as RequiredField] || key}* to: ${fieldValue}\n\nType *proceed* when ready, or keep editing with \`edit Field: New Value\`.`)
```

### Call 7

```ts
sendWhatsAppMessage(
      phone,
      `Type *proceed* to review your listing, or edit a field with \`edit Field: New Value\`.`
    )
```

### Call 8

```ts
sendWhatsAppMessage(phone, `Type *publish* to submit your listing, or \`edit Field: Value\` to make changes.`)
```

### Call 9

```ts
sendWhatsAppMessage(phone, `🔍 Reading your business material with AI... Please give us a moment.`)
```

### Call 10

```ts
sendWhatsAppMessage(phone, msg)
```

### Call 11

```ts
sendWhatsAppMessage(phone, msg)
```

### Call 12

```ts
sendWhatsAppMessage(
      phone,
      `✅ Saved.\n\n${getPromptForField(missing[nextIndex])}\n\n(${nextIndex + 1}/${missing.length})`
    )
```

### Call 13

```ts
sendWhatsAppMessage(
      phone,
      `📞 *Calls number*\n\n` +
        `The WhatsApp number you used to register (${phone}) is your WhatsApp number.\n\n` +
        `Which number can your customers *call* you on? Reply with a number, or type *skip* if it's the same.`
    )
```

### Call 14

```ts
sendWhatsAppMessage(
    phone,
    `🏪 *Your listing — Ready to submit*\n\n` +
      `✓ Name: ${name}\n` +
      `✓ Category: ${category}\n` +
      `✓ City: ${city}\n` +
      `✓ Phone: ${phoneVal}\n` +
      `${voicePhoneVal ? `✓ Calls: ${voicePhoneVal}\n` : ''}` +
      `${area ? `✓ Area: ${area}\n` : ''}` +
      `${description ? `✓ Description: ${description}\n` : ''}` +
      `${website ? `✓ Website: ${website}\n` : ''}` +
      `${address ? `✓ Address: ${address}\n` : ''}` +
      `\nActivation: ${
        context.approvedPlan === 'trial'
          ? TRIAL_PLAN_LABEL + ' (starts when an admin approves)'
          : `Paid — USD ${formatUsd(PLAN_CONFIG['1m'].price)}/month, activated later from your portal`
      }\n\n` +
      `To edit a field, reply with: \`edit Field: New Value\`\n` +
      `Example: \`edit City: Bulawayo\`\n\n` +
      `Tap or type *publish* when ready.`
  )
```

### Call 15

```ts
sendWhatsAppMessage(phone, `⏳ Your listing is already being submitted. Please wait a moment.`)
```

### Call 16

```ts
sendWhatsAppMessage(
        phone,
        `ℹ️ *A listing with these details already exists.*\n\n` +
          `Your existing listing is pending review or already live. ` +
          `Edit it from your portal, or contact support if you need another branch listed.`
      )
```

### Call 17

```ts
sendWhatsAppMessage(phone, `❌ Error creating listing: ${result.error}\n\nPlease type *publish* to try again or *cancel*.`)
```

### Call 18

```ts
sendWhatsAppMessage(
    phone,
    selfRegistrationMessage({
      name: result.name,
      businessId: result.businessId,
      username: result.username,
    })
  )
```

## lib/casts.ts (2 calls)

### Call 1

```ts
sendWhatsAppMessage(phone, row.body)
```

### Call 2

```ts
sendWhatsAppMessage(row.created_by, lines.join('\n'))
```

## lib/category-education.ts (2 calls)

### Call 1

```ts
sendWhatsAppImage(
    phone,
    content.imageUrl,
    content.caption
  )
```

### Call 2

```ts
sendWhatsAppMessage(phone, content.caption)
```

## lib/chat-server.ts (1 calls)

### Call 1

```ts
sendWhatsAppMessage(digits, text)
```

## lib/listing-activation.ts (3 calls)

### Call 1

```ts
sendWhatsAppMessage(business.phone, paymentBody)
```

### Call 2

```ts
sendWhatsAppMessage(business.phone, renderChannelPitch(chLink))
```

### Call 3

```ts
sendWhatsAppMessage(
          payerWa,
          [
            '🎉 *Payment received!*',
            '',
            `${business?.name || 'The listing'} is paid and active until ${expiresAt.toISOString().slice(0, 10)}.`,
            '',
            'Thank you for supporting the directory!',
          ].join('\n')
        )
```

## lib/listing-create.ts (4 calls)

### Call 1

```ts
sendWhatsAppMessage(
      process.env.ADMIN_WHATSAPP,
      [
        '🚨 *YELLOW PAGES SUBMISSION: VERIFY FAST*',
        '',
        'A public-service listing was just submitted and needs priority verification.',
        '',
        `Name: ${name.trim()}`,
        `Category: ${cleanCategories.join(', ')}`,
        `Location: ${location}`,
        `Phone: ${fullPhone}`,
        '',
        `Profile: ${siteUrl}/business/${inserted.slug || inserted.id}`,
        `Review: ${siteUrl}/admin`,
        '',
        'Verify ASAP so it appears in the Emergency & Essential Services strip and /yellow-pages.',
      ].join('\n')
    )
```

### Call 2

```ts
sendWhatsAppTemplate(fullPhone, tpl, [name.trim(), statusText, editLink])
```

### Call 3

```ts
sendWhatsAppMessage(
          fullPhone,
          [
            `✅ *LISTING RECEIVED: ${name.trim()}*`,
            '',
            `Your listing on WA Directory is ${statusText}.`,
            '',
            'Verification status: ⏳ Pending review',
            'Public-service listings are prioritized by our team.',
            '',
            'Edit your listing anytime with your private link:',
            editLink,
            '',
            'Keep this link safe: anyone with it can edit your listing.',
          ].join('\n')
        )
```

### Call 4

```ts
sendWhatsAppMessage(
          fullPhone,
          selfRegistrationMessage({ name: name.trim(), businessId, username: normalizedUsername })
        )
```

## lib/orders.ts (2 calls)

### Call 1

```ts
sendWhatsAppTemplate(params.supplierPhone, SUPPLIER_ORDER_TEMPLATE, [
    params.shopName,
    params.items,
  ])
```

### Call 2

```ts
sendWhatsAppMessage(
    params.supplierPhone,
    `🧺 *New order on WA Directory*\n\n` +
      `${params.items}\n\n` +
      `Reply to this message to confirm, or tap "I can supply" when available.`
  )
```

## lib/registration-routing.ts (2 calls)

### Call 1

```ts
sendWhatsAppMessage(`+${number}`, forwardingMessage(bundle))
```

### Call 2

```ts
sendWhatsAppMessage(
        `+${actor}`,
        agentReceiptMessage({
          name: route.name,
          ownerPhone: route.ownerPhone,
          admins: Math.max(forwardedTo, 1),
        })
      )
```

## lib/support-handover.ts (2 calls)

### Call 1

```ts
sendWhatsAppMessage(
          digits,
          [
            '🙋 *Passed to our team*',
            '',
            'Thanks for your patience — a person from WA Directory will reply in this chat.',
            '',
            "You don't need to send it again; they can see this conversation.",
          ].join('\n')
        )
```

### Call 2

```ts
sendWhatsAppMessage(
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
```

## lib/whatsapp-flows.ts (2 calls)

### Call 1

```ts
sendWhatsAppMessage(
      phone,
      `🎉 *Listing Submitted via WhatsApp Flow!*

Your listing for *${result.name}* is received and pending admin review.
Business ID: ${result.businessId}
Username: @${result.username}

We will notify you as soon as your listing is verified.`
    )
```

### Call 2

```ts
sendWhatsAppFlow(
    to,
    flowId,
    message,
    flowToken,
    'navigate',
    'Open Form',
    '3.0'
  )
```

## app/api/account/forgot/route.ts (2 calls)

### Call 1

```ts
sendWhatsAppMessage(
          given,
          [
            '🔐 *Create your WA Directory portal password*',
            '',
            'Your listing does not have a portal account yet — set a password here:',
            `${SITE_URL}/account-setup?token=${token}`,
            '',
            'The link is private to your listing. Once the password is set you can log in at',
            `${SITE_URL}/login with this WhatsApp number.`,
          ].join('\n')
        )
```

### Call 2

```ts
sendWhatsAppMessage(
      given,
      [
        '🔐 *WA Directory login code*',
        '',
        `Your one-time code is: *${otp}*`,
        'It expires in 10 minutes. Never share it with anyone.',
      ].join('\n')
    )
```

## app/api/admin/accounts/route.ts (1 calls)

### Call 1

```ts
sendWhatsAppMessage(
            business.phone,
            [
              '🔑 *Your WA Directory password was reset*',
              '',
              `New password: ${new_password}`,
              'Log in at ' + (SITE_URL) + '/login and change it if you wish.',
            ].join('\n')
          )
```

## app/api/admin/add/route.ts (1 calls)

### Call 1

```ts
sendWhatsAppMessage(`+${ownerDigits}`, ownerMessage)
```

## app/api/admin/delete/route.ts (1 calls)

### Call 1

```ts
sendWhatsAppMessage(
        '+' + digits,
        [
          `🗑️ *LISTING REMOVED: ${b.name}*`,
          '',
          'Your listing on WA Directory has been removed by our team.',
          '',
          'If you believe this was a mistake or want to re-list, please contact our support team.',
        ].join('\n')
      )
```

## app/api/admin/digest/route.ts (1 calls)

### Call 1

```ts
sendWhatsAppMessage(admin, text)
```

## app/api/admin/feature-requests/route.ts (2 calls)

### Call 1

```ts
sendWhatsAppMessage(
            '+' + digitsOnly(biz.phone),
            [
              `Hi! We couldn't approve *"${req.name}"* as your ${typeLabel}.`,
              '',
              'Please review your listing, or suggest a correction by contacting us.',
              `Your listing: ${profileUrl}`,
              'WA Directory team',
            ].join('\n')
          )
```

### Call 2

```ts
sendWhatsAppMessage(
            '+' + digitsOnly(biz.phone),
            `✅ Thanks! We've filed *${req.name}* under the existing *${result.name}* category, so buyers searching either word will find you.\n\nYour listing: ${profileUrl}`
          )
```

## app/api/admin/name-contests/route.ts (2 calls)

### Call 1

```ts
sendWhatsAppMessage(
          contest.contestant_phone,
          [
            '✅ *Name contest approved!*',
            '',
            `Your claim for @${contest.contested_username} has been approved.`,
            'Contact admin to complete the transfer.',
          ].join('\n')
        )
```

### Call 2

```ts
sendWhatsAppMessage(
          contest.contestant_phone,
          [
            '❌ *Name contest rejected*',
            '',
            `Your claim for @${contest.contested_username} was not approved.`,
            note ? `Reason: ${note}` : '',
            'Choose a different username or contact us for more information.',
          ].filter(Boolean).join('\n')
        )
```

## app/api/admin/notify-new-business/route.ts (1 calls)

### Call 1

```ts
sendWhatsAppMessage(adminPhone, message)
```

## app/api/admin/rankings/route.ts (3 calls)

### Call 1

```ts
sendWhatsAppMessage(
                business.phone,
                [
                  '🎉 *Your bid was approved!*',
                  '',
                  `Your business is now in the top 3 for *${spot.category}*${spot.city ? ` in ${spot.city}` : ''} (position #${spot.position}).`,
                  `Period: ${spot.period_start || start} → ${spot.period_end || end}`,
                  '',
                  'Manage it anytime in your portal.',
                ].join('\n')
              )
```

### Call 2

```ts
sendWhatsAppMessage(
            biz.phone,
            [
              'ℹ️ *Ranking auction reset*',
              '',
              `The ranking auction for *${category}*${cityKey ? ` in ${cityKey}` : ''} was reset by the directory team.`,
              ...lines,
              'Results now follow the default order and the bidding base price restarts from $0.10.',
              '',
              'You can bid again anytime from your portal:',
              portalUrl,
            ].join('\n')
          )
```

### Call 3

```ts
sendWhatsAppMessage(business.phone, message)
```

## app/api/admin/subscriptions/route.ts (3 calls)

### Call 1

```ts
sendWhatsAppMessage(
            business.phone,
            [
              '🎉 *Your premium subscription is active!*',
              '',
              `Enjoy full statistics, conversations, bidding and competitor insights until ${expiresAt.toISOString().slice(0, 10)}.`,
              '',
              'Open your portal to explore: ' + (SITE_URL) + '/portal',
            ].join('\n')
          )
```

### Call 2

```ts
sendWhatsAppMessage(
          business.phone,
          [
            '🎉 *90-Day FREE Trial Activated!*',
            '',
            `Your business *${business.name}* is now live on WA Directory!`,
            '',
            `⏰ Trial period: ${now.toISOString().slice(0, 10)} to ${result.trialExpiresAt.slice(0, 10)}`,
            '',
            'No payment required. At the end of 90 days, you\'ll receive a reminder to renew.',
            '',
            `Profile: ${SITE_URL}/business/${business.slug || business.name}`,
            '',
            'Reply *help* anytime.',
          ].join('\n')
        )
```

### Call 3

```ts
sendWhatsAppMessage(
            business.phone,
            [
              '🎉 *Your IT Concierge support is active!*',
              '',
              `Your ${existing.tier} package is active until ${expiresAt.toISOString().slice(0, 10)}.`,
              '',
              'Your dedicated concierge will be in touch via WhatsApp shortly.',
            ].join('\n')
          )
```

## app/api/cron/daily/route.ts (13 calls)

### Call 1

```ts
sendWhatsAppMessage(
      biz.phone,
      [
        '⏰ *Your ranking spot expires soon*',
        '',
        `Your #${s.position} spot for *${s.category}*${s.city ? ` in ${s.city}` : ''} ends on ${s.period_end}.`,
        '',
        `Renew or bid for next month before it expires:`,
        `${SITE_URL}/portal/ranking`,
      ].join('\n')
    )
```

### Call 2

```ts
sendWhatsAppMessage(
      biz.phone,
      [
        '⏰ *Your premium subscription expires soon*',
        '',
        `Your subscription ends on ${s.expires_at ? s.expires_at.slice(0, 10) : 'soon'}.`,
        'Renew to keep full statistics, conversations and bidding:',
        `${SITE_URL}/portal/billing`,
      ].join('\n')
    )
```

### Call 3

```ts
sendWhatsAppMessage(to, personalReminderBody('soon', s, biz, daysLeft))
```

### Call 4

```ts
sendWhatsAppMessage(
          biz.phone,
          [
            '⏰ *Your WA Directory listing expires soon*',
            '',
            `${biz.name} (@${biz.username || 'N/A'}) expires in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}.`,
            '',
            `Pay USD ${formatUsd(PLAN_CONFIG['1m'].price)} to renew. Anyone can pay for you:`,
            `${SITE_URL}/pay`,
            '',
            `Or renew from your portal:`,
            `${SITE_URL}/portal/billing`,
          ].join('\n')
        )
```

### Call 5

```ts
sendWhatsAppMessage(to, personalReminderBody('final', s, biz))
```

### Call 6

```ts
sendWhatsAppMessage(
          biz.phone,
          [
            '🚨 *FINAL NOTICE: Your listing expires TOMORROW!*',
            '',
            `${biz.name} (@${biz.username || 'N/A'}) will be hidden from search results.`,
            '',
            `Pay USD ${formatUsd(PLAN_CONFIG['1m'].price)} now to stay live:`,
            `${SITE_URL}/pay`,
          ].join('\n')
        )
```

### Call 7

```ts
sendWhatsAppMessage(to, personalReminderBody('expired', s, biz, daysExpired))
```

### Call 8

```ts
sendWhatsAppMessage(
        biz.phone,
        [
          '⚠️ *Your listing has expired*',
          '',
          `${biz.name} (@${biz.username || 'N/A'}) expired ${daysExpired} day${daysExpired !== 1 ? 's' : ''} ago.`,
          `It will be hidden in ${daysUntilHidden} day${daysUntilHidden !== 1 ? 's' : ''}.`,
          '',
          `Pay USD ${formatUsd(PLAN_CONFIG['1m'].price)} to restore visibility:`,
          `${SITE_URL}/pay`,
        ].join('\n')
      )
```

### Call 9

```ts
sendWhatsAppMessage(to, personalReminderBody('hidden', s, biz))
```

### Call 10

```ts
sendWhatsAppMessage(
        biz.phone,
        [
          '❌ *Your listing has been hidden*',
          '',
          `${biz.name} (@${biz.username || 'N/A'}) is no longer visible in the directory.`,
          '',
          `Pay to restore it:`,
          `${SITE_URL}/pay`,
        ].join('\n')
      )
```

### Call 11

```ts
sendWhatsAppMessage(
      biz.phone,
      `⏳ *Trial Expiring in 7 Days*

Your 90-day free trial expires on ${trial.trial_expires_at?.slice(0, 10)}.

To continue your listing:
• Visit ${SITE_URL}/pay?business_id=${biz.business_id}
• Or reply *renew* to see subscription options

Your listing will become inactive after the trial ends.`
    )
```

### Call 12

```ts
sendWhatsAppMessage(
      biz.phone,
      `⚠️ *Trial Ends in 3 Days*

Your 90-day free trial expires on ${trial.trial_expires_at?.slice(0, 10)}.

Time to choose:
• Reply *renew* for subscription options
• Or visit ${SITE_URL}/pay?business_id=${biz.business_id}

Your listing will become inactive after the trial ends.`
    )
```

### Call 13

```ts
sendWhatsAppMessage(
      biz.phone,
      `⏰ *Your Free Trial Has Expired*

Your 90-day trial ended on ${trial.trial_expires_at?.slice(0, 10)}.

Your listing is no longer visible in the directory.

To go live again:
• Visit ${SITE_URL}/pay?business_id=${biz.business_id}
• Or reply *renew* to choose a plan

${formatUsd(PLAN_CONFIG['1m'].price)}/month — 1 Month
${formatUsd(PLAN_CONFIG['6m'].price)} — 6 Months (most popular, save ${formatUsd(PLAN_CONFIG['1m'].price * 6 - PLAN_CONFIG['6m'].price)})
${formatUsd(PLAN_CONFIG['12m'].price)} — 12 Months (save ${formatUsd(PLAN_CONFIG['1m'].price * 12 - PLAN_CONFIG['12m'].price)})

Contact support if you need help.`
    )
```

## app/api/cron/trial-reminders/route.ts (3 calls)

### Call 1

```ts
sendWhatsAppMessage(
          business.phone,
          `⏳ *Trial Expiring in 7 Days*

Your 90-day free trial expires on ${trial.trial_expires_at?.slice(0, 10)}.

To continue your listing:
• Reply *renew* for subscription options
• Or visit ${SITE_URL}/pay?business_id=${business.business_id}

Your listing will become inactive after the trial ends.`
        )
```

### Call 2

```ts
sendWhatsAppMessage(
          business.phone,
          `⚠️ *Trial Expiring in 3 Days*

Your 90-day free trial expires on ${trial.trial_expires_at?.slice(0, 10)}.

⚡ Time to act now!
• Reply *renew* for subscription options
• Or visit ${SITE_URL}/pay?business_id=${business.business_id}

Your listing will become inactive after the trial ends.`
        )
```

### Call 3

```ts
sendWhatsAppMessage(
          business.phone,
          `⏰ *Trial Expired*

Your 90-day free trial ended on ${trial.trial_expires_at?.slice(0, 10)}.

To reactivate your listing:
• Visit ${SITE_URL}/pay?business_id=${business.business_id}
• Choose your subscription plan (${formatUsd(PLAN_CONFIG['1m'].price)}/month, ${formatUsd(PLAN_CONFIG['6m'].price)}/6mo, ${formatUsd(PLAN_CONFIG['12m'].price)}/year)

Contact support if you need assistance.`
        )
```

## app/api/name-contest/route.ts (1 calls)

### Call 1

```ts
sendWhatsAppMessage(
        process.env.ADMIN_WHATSAPP,
        [
          '⚠️ *NAME CONTEST SUBMITTED*',
          '',
          `Contestant: ${contestant_name.trim()} (${contestant_phone.trim()})`,
          `Claims username: @${normalized}`,
          existing ? `Currently held by: ${existing.name} (${existing.city || 'unknown city'})` : 'No existing holder found',
          reason ? `Reason: ${reason.trim()}` : '',
          '',
          `Review: ${siteUrl}/admin`,
        ].filter(Boolean).join('\n')
      )
```

## app/api/pay/route.ts (1 calls)

### Call 1

```ts
sendWhatsAppMessage(phone, text)
```

## app/api/pay/simulate/route.ts (1 calls)

### Call 1

```ts
sendWhatsAppMessage(
      business.phone,
      [
        '🎉 *Your premium subscription is active!*',
        '',
        `Enjoy full statistics, conversations, bidding and competitor insights until ${expiresAt.toISOString().slice(0, 10)}.`,
        '',
        'Open your portal to explore: ' + (SITE_URL) + '/portal',
      ].join('\n')
    )
```

## app/api/portal/billing/activate-trial/route.ts (1 calls)

### Call 1

```ts
sendWhatsAppMessage(
        business.phone,
        [
          '🎉 *90-Day FREE Trial Activated!*',
          '',
          `Your business listing is now live on WA Directory!`,
          '',
          `📅 Trial period: ${now.toISOString().slice(0, 10)} to ${result.trialExpiresAt.slice(0, 10)}`,
          '',
          '✅ No payment required and no automatic charge at the end.',
          '',
          `Profile: ${SITE_URL}/business/${business.slug || business.username || ''}`,
          '',
          'Reply *help* anytime.',
        ].join('\n')
      )
```

## app/api/portal/billing/renew-listing/route.ts (1 calls)

### Call 1

```ts
sendWhatsAppMessage(
        process.env.ADMIN_WHATSAPP,
        [
          '💰 *LISTING RENEWAL REQUEST*',
          '',
          `Business: ${business.name}`,
          `Username: @${business.username || 'N/A'}`,
          `Plan: ${planLabel}`,
          `Amount: USD ${amount.toFixed(2)}`,
          hasProAssistance ? 'Add-on: Pro WhatsApp catalog setup' : '',
          '',
          `Owner requesting renewal from portal.`,
          `Review: ${siteUrl}/admin`,
        ].filter(Boolean).join('\n')
      )
```

## app/api/portal/billing/upgrade/route.ts (1 calls)

### Call 1

```ts
sendWhatsAppMessage(
      admin,
      [
        '💎 *PREMIUM UPGRADE REQUEST*',
        '',
        `Business: *${business.name}*`,
        `Phone: ${business.phone}`,
        '',
        `Confirm payment & activate: ${SITE_URL}/admin`,
      ].join('\n')
    )
```

## app/api/portal/branches/route.ts (2 calls)

### Call 1

```ts
sendWhatsAppMessage(
    fullPhone,
    [
      `🏢 *BRANCH INVITE: ${actor.orgName}*`,
      '',
      `You have been added as the manager of *${name}* (${branchLabel}) on WA Directory.`,
      '',
      'Set your portal password to manage this branch:',
      setupLink,
      '',
      'Your branch portal shows only your branch — HQ manages its own view separately.',
      'Keep this link safe: anyone with it can claim this branch account.',
    ].join('\n')
  )
```

### Call 2

```ts
sendWhatsAppMessage(
    branch.phone,
    [
      `🏢 *BRANCH INVITE (re-sent): ${actor.orgName}*`,
      '',
      `Here is your portal setup link again for *${branch.name}*${branch.branch_label ? ` (${branch.branch_label})` : ''}.`,
      'Any earlier link for this branch no longer works.',
      '',
      'Set your portal password to manage this branch:',
      setupLink,
      '',
      'Your branch portal shows only your branch — HQ manages its own view separately.',
      'Keep this link safe: anyone with it can claim this branch account.',
    ].join('\n')
  )
```

## app/api/portal/businesses/bulk-delete/route.ts (1 calls)

### Call 1

```ts
sendWhatsAppMessage(
        '+' + digits,
        [
          `🗑️ *LISTING REMOVED: ${b.name}*`,
          '',
          'Your listing on WA Directory has been removed by your organization.',
          '',
          'If you believe this was a mistake or want to re-list, please contact your organization admin.',
        ].join('\n')
      )
```

## app/api/portal/ranking/route.ts (1 calls)

### Call 1

```ts
sendWhatsAppMessage(
      admin,
      [
        '💼 *NEW BID*',
        '',
        `Business: *${business?.name || 'Unknown'}*`,
        `Category: ${category}`,
        `Location: ${city || 'Nationwide'}`,
        'Bidding for: #1 (live auction)',
        `Bid: $${fee.toFixed(2)}`,
        resolved.mode === 'takeover'
          ? `Takeover (2× local fee $${currentFee.toFixed(2)})`
          : resolved.mode === 'nationwide'
            ? `Nationwide slot ($${NATIONWIDE_TOWN_FEE.toFixed(2)} × ${resolved.towns} open towns)`
            : currentFee > 0
              ? `Outbids current #1 ($${currentFee.toFixed(2)})`
              : 'Spot was open',
        `Payer EcoCash: +${payerClean}`,
        '',
        `Review: ${SITE_URL}/admin`,
      ].join('\n')
    )
```

## app/api/webhook/route.ts (34 calls)

### Call 1

```ts
sendWhatsAppMessage(
      admin,
      [
        '⚠️ *Verification message NOT delivered*',
        '',
        `${biz?.name || hit.businessName} · +${hit.phone}`,
        `Reason: ${reason}`,
        links.profile ? `Profile: ${links.profile}` : '',
        links.website ? `Website: ${links.website}` : '',
        '',
        `Relay it from Admin → Verifications, or run *verify message ${biz?.name || hit.businessName}* in the bot.`,
      ]
        .filter(Boolean)
        .join('\n')
    )
```

### Call 2

```ts
sendWhatsAppMessage(phone, 'Nothing to cancel right now. Type *help* to see what you can do, or just tell me what you are looking for.')
```

### Call 3

```ts
sendWhatsAppMessage(phone, `To confirm your bid of $${amount.toFixed(2)} (one-time), reply with:\n\`confirm ${amount.toFixed(2)} <your-ecocash-phone> <category> [in <city> | nationwide]\`\n\nExample: \`confirm ${amount.toFixed(2)} 0771234567 plumbing in Harare\``)
```

### Call 4

```ts
sendWhatsAppMessage(
            phone,
            category
              ? `Type the amount, then confirm in this format:\n\`confirm <amount> <ecocash-number> ${category}${city ? ` in ${city}` : ' nationwide'}\``
              : 'Reply with: `confirm <amount> <phone> <category> [in <city> | nationwide]`'
          )
```

### Call 5

```ts
sendWhatsAppMessage(phone, 'No business found for this WhatsApp number. Register first with *register*.')
```

### Call 6

```ts
sendWhatsAppMessage(phone, 'No business found for this WhatsApp number. Register first with `register`.')
```

### Call 7

```ts
sendWhatsAppMessage(phone, 'Your listing has no categories. Add categories via the portal to bid.')
```

### Call 8

```ts
sendWhatsAppMessage(phone, response)
```

### Call 9

```ts
sendWhatsAppMessage(
      phone,
      `✅ *Package Selected: ${plan.label} — USD ${formatUsd(plan.price)}*\n\n` +
      `Now please provide your *EcoCash number* (must be an Econet number starting with 077, 078, or 073) to proceed with payment.\n\n` +
      `Example: 0771234567`
    )
```

### Call 10

```ts
sendWhatsAppMessage(phone, '❌ Session error: business ID missing. Please contact support.')
```

### Call 11

```ts
sendWhatsAppMessage(
      phone,
      `❌ ${result.error || 'Could not activate the trial.'}\n\n` +
        `You can still activate with a paid plan by typing *payment*.`
    )
```

### Call 12

```ts
sendWhatsAppMessage(
    phone,
    `🎉 *${TRIAL_PLAN_LABEL} activated!*\n\n` +
      `Your business *${context.businessName}* is now live on WA Directory!\n\n` +
      `📅 Trial period: ${new Date().toISOString().slice(0, 10)} to ${result.trialExpiresAt.slice(0, 10)}\n\n` +
      `No payment is required and you will not be charged automatically. ` +
      `We will remind you 7 days and 3 days before it ends.\n\n` +
      `• Profile: ${SITE_URL}/business/${context.businessSlug || context.businessName}\n\n` +
      `Reply *help* anytime.`
  )
```

### Call 13

```ts
sendWhatsAppMessage(
    phone,
    `Reply with:\n` +
      `• *trial* — Start your ${TRIAL_PLAN_LABEL} (no payment)\n` +
      `• *1* or *1m* — Pay ${formatUsd(PLAN_CONFIG['1m'].price)} for 1 month\n` +
      `• *6* or *6m* — Pay ${formatUsd(PLAN_CONFIG['6m'].price)} for 6 months\n` +
      `• *12* or *12m* — Pay ${formatUsd(PLAN_CONFIG['12m'].price)} for 12 months`
  )
```

### Call 14

```ts
sendWhatsAppMessage(
    phone,
    `Your 90-day free trial is active until *${context.trialExpiresAt?.slice(0, 10) || 'TBD'}*.\n\n` +
    `Type *paid* for subscription status, or *help* for commands.`
  )
```

### Call 15

```ts
sendWhatsAppMessage(
    phone,
    `⏳ *Trial Expiring Soon*\n\n` +
    `Your 90-day free trial expires in 3 days.\n\n` +
    `Type *paid* to renew now or *help* to see options.`
  )
```

### Call 16

```ts
sendWhatsAppMessage(
    phone,
    `⏰ *Trial Expired*\n\n` +
    `Your 90-day free trial has ended.\n\n` +
    `Your listing is now inactive.\n\n` +
    `Type *paid* to renew your subscription and go live again.\n\n` +
    `Contact support if you need assistance.`
  )
```

### Call 17

```ts
sendWhatsAppMessage(
    phone,
    `🤖 *WA Directory Help*\n\n` +
    `📊 Trial ends in ${daysRem > 0 ? `${daysRem} days` : 'soon'}\n\n` +
    `*Commands:*\n` +
    `• *paid* — Check subscription status\n` +
    `• *pay* — Renew subscription\n` +
    `• *help* — This menu\n\n` +
    `Your listing: ${SITE_URL}/business/${context.businessSlug || context.businessName || 'your-listing'}`
  )
```

### Call 18

```ts
sendWhatsAppMessage(
    phone,
    `📊 *Subscription Status*\n\n` +
    `Type: FREE TRIAL\n` +
    `Expires: ${context.trialExpiresAt?.slice(0, 10)}\n` +
    `Days remaining: ${daysRem > 0 ? `${daysRem} days` : 'Expired'}\n\n` +
    `When trial ends, renew with \`pay\` for your preferred plan.`
  )
```

### Call 19

```ts
sendWhatsAppMessage(
      phone,
      '❌ *Invalid EcoCash Number*\n\n' +
      'Please enter a valid Econet number (starts with 077, 078, or 073).\n\n' +
      'Example: 0771234567 or 263771234567'
    )
```

### Call 20

```ts
sendWhatsAppMessage(
      phone,
      '❌ *EcoCash requires an Econet number*\n\n' +
      'Please provide a number starting with 077, 078, or 073.\n\n' +
      'Other networks (NetOne, Telecel) are not supported for EcoCash payments.'
    )
```

### Call 21

```ts
sendWhatsAppMessage(phone, '❌ Session error: no package selected. Please start over.')
```

### Call 22

```ts
sendWhatsAppMessage(
      phone,
      '💚 *Listing is free right now* — there is no payment to make.\n\n' +
        'Our team will continue with your listing. Type *help* if you need anything.'
    )
```

### Call 23

```ts
sendWhatsAppMessage(phone, '❌ Session error: business ID missing. Please contact support.')
```

### Call 24

```ts
sendWhatsAppMessage(phone, '❌ Failed to create payment record. Please try again.')
```

### Call 25

```ts
sendWhatsAppMessage(phone, '❌ Failed to prepare the payment record. Please try again.')
```

### Call 26

```ts
sendWhatsAppMessage(
      phone,
      `❌ *Payment Initiation Failed*\n\n${result.error || 'Could not start EcoCash payment. Please try again.'}`
    )
```

### Call 27

```ts
sendWhatsAppMessage(
    phone,
    `✅ *EcoCash Payment Initiated*\n\n` +
    `A payment request for *$${amount.toFixed(2)}* has been sent to *${formatPhone(normalized)}*.\n\n` +
    `Action Required:\n` +
    `1. Check your phone for the EcoCash prompt\n` +
    `2. Enter your EcoCash PIN to authorize\n` +
    `3. You'll receive a confirmation SMS\n\n` +
    `⏳ This will complete automatically. Do not send another number.\n\n` +
    `*Reference:* ${paynowRef}`
  )
```

### Call 28

```ts
sendWhatsAppMessage(
      phone,
      `⏳ *Payment Still Pending*\n\n` +
      `Your EcoCash payment is being processed. This usually takes 1-2 minutes.\n\n` +
      `Reference: ${context.paynowReference || 'N/A'}\n\n` +
      `If you authorized the payment but it's not completing, type *retry* or wait a moment.`
    )
```

### Call 29

```ts
sendWhatsAppMessage(
    phone,
    `⏳ Your payment is still processing. Please wait for the EcoCash confirmation SMS.\n\n` +
    `Type *status* to check, or *retry* to resend the payment prompt.`
  )
```

### Call 30

```ts
sendWhatsAppMessage(
      phone,
      `🔄 *Resubmit Your Listing*\n\n` +
      `Your previous listing was rejected: ${reason}\n\n` +
      `To submit a new listing, send *register* and follow the prompts.`
    )
```

### Call 31

```ts
sendWhatsAppMessage(
    phone,
    `❌ *Listing Rejected*\n\n` +
    `Reason: ${reason}\n\n` +
    `You can:\n` +
    `• Type *resubmit* to start a new listing\n` +
    `• Contact support if you believe this was an error`
  )
```

### Call 32

```ts
sendWhatsAppMessage(phone, trialBody)
```

### Call 33

```ts
sendWhatsAppMessage(phone, trialBody)
```

### Call 34

```ts
sendWhatsAppMessage(business.phone, rejectionBody)
```

