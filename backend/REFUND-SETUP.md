# Cancellation and refund rollout

Policy chosen by the user: only the owning artisan may cancel a paid order, before shipping. Buyers cannot initiate cancellation through this feature. The entire artisan order is refunded; other artisan orders from the same payment are unaffected. Shipped/delivered returns and discretionary partial item refunds are not implemented.

## Enable in TEST MODE

1. Deploy the refund implementation with `REFUNDS_ENABLED=false` (also the default when absent).
2. Keep `RAZORPAY_KEY_ID` as a test key. Add `REFUNDS_ENABLED=true` to Render and backend/.env when ready to test, then redeploy. This implementation intentionally rejects live refund requests even when enabled; live rollout requires a separate review.
3. In the existing Razorpay TEST webhook, retain `payment.captured` and `order.paid`. Also select `refund.created`, `refund.processed` and `refund.failed`. Do not create a second webhook or change the secret.
4. Use a test paid order and sign in as its artisan. Studio → Orders Track → View → Cancellation and refund. Enter a reason and submit. The form explicitly confirms the amount and irreversible cancellation.
5. Order becomes cancelled, refund queued/pending. It must no longer be shippable. The backend retries/reconciles using a stable refund idempotency UUID, including after restarts.
6. Check Razorpay's Test refund record. Refresh the order and buyer account; only a processed gateway refund should display payment refunded. Stock returns once at this point. For a payment-review order, no stock is returned because none was allocated.
7. Buyer and artisan receive separate refund-processed emails when order emails are enabled. Check spam as well as inbox. Original order values remain for audit; cancelled orders contribute no current seller earnings/revenue.
8. Try a second cancellation, repeated refund events and a competing shipping update. No second refund or second stock increment is allowed.

## Failure and support handling

- `refunds` is the durable audit collection: original amount in paise, seller actor, reason, payment ID, stable idempotency key, provider refund ID, attempts, next retry and safe failure code.
- Polling runs while the API is awake, and webhooks can settle refunds sooner. Free-tier sleeping delays the worker; production needs an always-on worker.
- Failed or uncertain refunds keep the order cancelled and non-shippable. Funds are NOT displayed as refunded until Razorpay reports processed. Do not create a second request to work around a timeout.
- Review queue: read-only Atlas filter `{state: {$in: ['failed','review']}}` on `refunds`. Inspect the corresponding refund/payment in Razorpay before taking action. This iteration has no admin role; support handles the review queue through the provider dashboard and database inspection.
- External dashboard refunds detected before creation stop automatic processing for review. Unknown external webhook events do not automatically alter a HandArt order, because a payment can contain several sellers. Do not perform an extra dashboard refund without reconciling prior requests.
- A definitively failed refund requires operator resolution. This code does not blindly create a new refund with a new key.
- Current refund feature is test-only. Live payment activation, payout settlement, tax adjustments, after-shipping returns and partial-item refunds remain launch work.

References:
- https://github.com/razorpay/markdown-docs/blob/master/api/refunds/normal-refunds-idempotent.md
- https://github.com/razorpay/markdown-docs/blob/master/webhooks/refunds.md
