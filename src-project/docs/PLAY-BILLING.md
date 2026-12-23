# Anthony ASI — Google Play subscriptions

Terms (Anthony, 2026-12-23): Free = 10 chats/day + 5 images/day, no trial, no card upfront. Unlimited = $10/month via Google Play subscription.

## Play Console setup (owner steps — not yet verified live)
1. Play Console → Anthony ASI app → Monetize → Products → Subscriptions → Create subscription
   - Product ID: `anthony_asi_unlimited_monthly`
   - Name: Anthony ASI Unlimited
   - Base plan ID: `monthly`, auto-renewing, billing period 1 month, price $10.00 USD (set regional prices)
   - No free trial / no intro offer (per terms above)
2. Activate base plan. Add license testers for testing.
3. Native shell (TWA/Android wrapper) must implement Play Billing Library: query product, launch billing flow, acknowledge purchase, restore entitlements on launch.
4. Server verification: send purchase token to backend, verify with Google Play Developer API (service account), store entitlement; handle RTDN notifications for renew/cancel/refund.
5. Web checkout is separate (Stripe not configured on ASI deployment); do not sell the Play product on web.

## Status
- Code/config in repo: quota constants + billing config endpoint (`/api/restore?r=billing-config`), paywall copy in docs.
- NOT live: Play Console product creation/activation, native shell billing flow, server token verification, and RTDN are unverified until Console shows the product active and a license-tester purchase succeeds.
