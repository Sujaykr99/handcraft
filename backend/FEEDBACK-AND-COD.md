# Direct artisan orders and product feedback

CURRENT SCOPE (6 December 2026): COD/pay at handover ONLY, 0% commission. Online checkout is hidden and new online orders are disabled by default (ONLINE_PAYMENTS_ENABLED=false). Razorpay activation, bank/KYC and Route payouts are deferred, not COD launch blockers. Prior online-plan entries below are historical. Existing payment reconciliation is retained.


User decisions, 3 December 2026: offer online payment plus COD; artisans arrange delivery, any extra delivery charge and returns directly with the buyer before dispatch. Buyers must acknowledge that arrangement. No shipping rate, tax treatment or return period has been invented.

New online orders have a fixed 10% HandArt commission, rounded to the nearest paise per artisan order; the artisan share is the remaining 90% (with paise rounding). COD commission is 0%; the artisan keeps the full product amount. Gateway and Route charges must be covered from HandArt’s share, not deducted again from the artisan share. Legacy COMMISSION_PERCENT values are ignored; historical orders are not rewritten. Recorded seller earnings are not proof of a completed transfer. Commission tax treatment and actual provider pricing remain launch checks.

## COD rollout

- Set `COD_ENABLED=true` on Render (and local development when needed) after deployment. It defaults to enabled unless explicitly set to false. Checkout reads the available methods from the server.
- Product totals come from the database, with an atomic stock decrement and a unique buyer/attempt checkout. Retries reuse the same key. One order is created per artisan. COD stock does not expire automatically; an artisan must fulfil or cancel the order.
- COD starts confirmed/unpaid. The artisan contacts the buyer, prepares the order, then marks it processing. After actual handover/delivery and receipt of the exact product total, the artisan opens the order and explicitly confirms payment received. The order becomes delivered/paid. Extra delivery charges are agreed outside this product total and are not recorded as platform revenue.
- Only the owning artisan can cancel before shipping while unpaid. Cancellation restores stock once and sends cancellation emails; no online refund is created. Delivered/collected COD orders cannot use Razorpay refunds. Failed-delivery/return reconciliation after shipping is still a manual support procedure, not implemented as a self-service flow.
- COD commission is 0%: the artisan collects and keeps the full product amount. HandArt collects no COD fee. Seller earnings remain zero in the order view until payment collection is confirmed. Do not describe recorded COD money as a Razorpay settlement.
- Keep seller collection confirmation truthful. An artisan's confirmation is not independent payment verification. This release has no courier integration or automatic proof of handover.
- Hosted test: enable COD, order a test item, confirm buyer/artisan emails say unpaid, verify stock falls once, cancel once and check stock restoration. Make another test order, progress to processing, confirm collection and delivery once, and verify repeat actions cannot duplicate stock or emails.

## Online payments

Existing Razorpay Test Mode remains available and is labelled explicitly as test-only. Creating live online orders is blocked until the marketplace settlement rollout is implemented. Existing capture/verify/refund reconciliation is retained. Do not replace test keys with live keys as a shortcut.

The owner's desired model requires Route activation and artisan Linked Accounts, then server-owned mapping from each seller to their approved account, transfer/reversal idempotency, onboarding readiness checks, settlement reconciliation and live-mode refund tests. These are not implemented by this COD release. Account activation and seller KYC/bank onboarding are external requirements. Do not store bank details in ordinary product/profile fields or share them in chat.

Reference: https://razorpay.com/route/

## Verified-purchase feedback

- Buyers may submit one review per product after a paid order is delivered, including a COD order whose collection was confirmed. The server checks purchase ownership. Unpaid, cancelled, refunded and undelivered orders do not qualify.
- Ratings are whole numbers 1â€“5; text is 10â€“1500 characters. Buyers can edit/delete their own review. Public pages show first name only, rating, text, dates and the verified-purchase badge, never email, buyer ID or order ID. Text renders as text, not HTML. Lists are paginated ten per page; averages exclude hidden reviews.
- Authenticated users may report a review with a reason. Reports are unique per review/reporter and do not automatically hide content; seller complaints cannot automatically erase negative feedback.
- `npm run ops:status` includes `openReviewReports`. The database owner must inspect reported content, using the `reviewreports` collection and its review reference. Confirm the content before setting the corresponding review's `hidden` field true. Record the reason and resolution in the report and set status resolved. Never delete a review merely because it has a low rating. This release has no admin moderation dashboard or automatic alert system.
- A hidden review stays hidden after editing, deletion and reposting. Deletion clears the review text and excludes its score from public results, while retaining the unique buyer/product record and moderation flag. An eligible buyer can replace a deleted visible review; existing report references remain valid. A ban workflow is not included.
- Hosted test: on a delivered, paid test order use My Account â†’ Orders â†’ Review product; submit, edit, reload, and delete. Confirm a different buyer cannot write without a delivered purchase. Check mobile and keyboard controls.

## Remaining real-launch decisions

Route/provider activation and seller onboarding; actual delivery/returns agreements; any applicable invoices/taxes; always-on processing and real-phone/screen-reader checks. Website wording is an acknowledgement of the artisan arrangement, not a waiver of responsibilities or a completed tax/legal assessment.

## COD finalization

Final owner decision: COD commission 0%; online commission remains 10%. Local HTTP checks verify buyer-only placement, artisan ownership, disabled checkout, shipping restrictions and explicit payment collection. Failed cart cleanup retains the checkout attempt to prevent duplicate ordering on retry. Historical orders retain their original amounts.
