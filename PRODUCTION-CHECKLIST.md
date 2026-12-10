# Current launch status — 10 December 2026

This section supersedes the historical checklists below. **Current phase: artisan recruitment, with no available products. COD/pay at handover only; 0% HandArt commission.** Razorpay activation, bank details, Route and online payments are out of scope.

## Completed in this release

- Archived the two owner-confirmed unavailable demo listings in MongoDB `test.archivedproducts`, retaining their IDs and records. They are removed from the public `products` collection and cannot be ordered. Accounts, prior orders, reviews, payment and refund records were not erased.
- Confirmed the live catalogue has zero products. New genuine listings must come from the artisans themselves.
- Added a welcoming empty catalogue, a direct artisan signup link, clear-filter guidance and mobile layout checks.
- Updated the homepage/signup wording to invite the first artisans; removed the unsupported claim of thousands of available products. Category/story imagery is identified as inspiration rather than merchandise.
- Added public `/how-it-works`, artisan setup instructions, COD/0% commission explanation, delivery/returns arrangements and the approved support email. Added sitewide help/contact links.
- Confirmed live storefront/API health, protected profile/order/moderation routes, and read-only database operational checks: no flagged payment review, refund, email-job, stock or review-report problems.
- Frontend lint/build and browser checks passed. All 61 backend tests passed against an isolated local replica set, zero skips. Production dependency audits: zero reported vulnerabilities.
- Created encrypted snapshots before and after demo retirement. Both were restored into new local databases; every collection's document hashes and indexes matched. Verification databases were removed afterward. Current snapshot: `C:\HandArtBackups\handart-snapshot-2026-12-10T06-50-35-527Z.ejson.enc` (12 collections).
- Added a public availability workflow in `.github/workflows/health.yml`: manual/on-change run and twice-hourly schedule after release. It checks storefront and database readiness through the public API, retries cold starts and fails the workflow on outage. It needs no database or email secrets. GitHub notification delivery depends on the owner's Actions notification settings; scheduled runs can be delayed or disabled after repository inactivity. This is availability monitoring, not a guarantee of immediate response or a replacement for internal job monitoring.

## Owner-dependent items — still pending, not silently marked complete

- Create and verify the HandArt website account `sujaykrsingh999@gmail.com`; it did not exist at the read-only check. Verify Render's `ADMIN_EMAILS` includes that email and that `/admin/reviews` opens for this account. No password or verification token has been invented.
- Backups are on C drive, as requested. They do not survive loss of the computer. Copy encrypted archives to an external drive/private cloud under the owner's control, and keep the key separately recoverable. No off-device destination was provided.
- Email domain authentication and independent inbox/recovery acceptance checks remain pending. Earlier user evidence showed order emails arriving in spam. Real first-artisan signup, delivery arrangements and order/email acceptance require an actual artisan and buyer; no fictitious listings or real orders were created for this release.
- Continuous internal job alerting needs an always-on host and configured notification delivery. The existing private monitor is not running continuously. Free Render sleep can delay in-process COD reminders/expiry.

The site can invite artisans without existing merchandise. This does not certify that every real-order or operational follow-up is complete. Release evidence is recorded below after deployment.

---

## Historical checklist (superseded where it conflicts with the current status)

# HandArt production checklist

CURRENT SCOPE (6 December 2026): COD/pay at handover ONLY, 0% commission. Online checkout is hidden and new online orders are disabled by default (ONLINE_PAYMENTS_ENABLED=false). Razorpay activation, bank/KYC and Route payouts are deferred, not COD launch blockers. Prior online-plan entries below are historical. Existing payment reconciliation is retained.


Updated 6 December 2026. Scope: the existing HandArt storefront, buyer dashboard, artisan studio, Express API and MongoDB. A checked local test does not certify a deployed service.

## Agreed task order

Latest launch choice: online payments plus COD, with 10% HandArt commission on new online orders and 0% on COD; provider charges covered from HandArt’s share, with artisans arranging delivery/extra charges/returns directly before dispatch and buyer acknowledgement. COD is feature-gated; live online order creation stays blocked until Route and seller settlement integration are ready. User reports Route/Linked Accounts are not yet set up. See `backend/FEEDBACK-AND-COD.md`.

- [x] Implemented verified delivered-purchase reviews, buyer ownership/edit/delete, rating summary, pagination and reports. Added purchase-ownership/privacy/concurrency tests.
- [x] Implemented idempotent COD orders, atomic stock updates, unpaid status, artisan-only pre-shipping cancellation/restock and explicit direct collection/delivery confirmation. Emails distinguish unpaid COD, cancellation and collection. COD has no HandArt fee; the artisan keeps the full product amount.
- [ ] Enable and test COD on hosted test orders; test product feedback on a delivered paid test order. Do not mark these deployed checks complete from local tests alone.
- [ ] Activate Razorpay Route, onboard artisan Linked Accounts, implement/test transfers/reversals and then review live online activation. Existing gateway setup cannot deliver the requested direct-artisan settlement on its own.

1. Rotate exposed credentials. User reports MongoDB password and JWT replacement; Cloudinary replacement verified through image upload and old key disabled. Render deployment succeeded after correcting MONGO_URI.
2. Payment testing: hosted success, browser-verification-blocked webhook confirmation, failed-payment and stock-expiry checks passed. Local concurrency/duplicate/late-capture tests passed. Remaining hosted stress/retry scenarios belong to the pre-live release checks below; keep Razorpay in Test Mode.
3. Set up automatic order EMAILS to both buyers and artisans using Brevo. WhatsApp is deferred until more than 10 users and an explicit decision to activate it. Do not enable WhatsApp automatically at that threshold.
4. Artisan-only pre-shipping cancellation/refunds: deployed; hosted test completed. Buyer cancellation is not allowed (user decision).
5. Add password recovery, email verification and buyer transactional email.
6. Configure monitoring, backups and reliability testing.
7. Complete mobile, accessibility and buyer/artisan journey QA.
8. Product feedback/reviews LAST: buyers rate and review products they purchased. The AI chatbot is cancelled; do not enable it.

## Hosted evidence supplied by the user â€” 29 November 2026

- [x] Successful image upload after credential rotation and successful Render deployment.
- [x] Test order ending `3aa2cf96`: buyer sees confirmed/paid, artisan sees the matching single order, quantity 1, INR 500.
- [x] Webhook-only test order ending `3aa2cf9d`: browser `/api/payments/verify` blocked (DevTools showed 1 affected), order still confirmed/paid.
- [x] Failed test payment: buyer confirmed only the two successful orders remain confirmed. Request blocking disabled afterward.
- [x] Stock release: read-only database check at approximately 07:14 IST confirmed stock 19, two paid holds and one expired unpaid reservation. Initial stock 21 minus two paid units equals 19. The server released the hold automatically; no stock was manually modified.
- [x] Read-only Razorpay Test API reconciliation: two gateway orders paid INR 500 each, matching local totals; failed checkout gateway order attempted with zero paid.

## Order email setup â€” in progress

## Account recovery â€” 30 November 2026

- [x] Forgot/reset password pages and buyer/artisan email-verification controls implemented with existing Brevo configuration.
- [x] Thirty-minute hashed single-use tokens, atomic consumption, generic recovery responses, IP and per-account throttles, and session revocation after reset.
- [x] Existing suite passed (35 tests before the additional HTTP check); all 7 focused recovery tests passed including expired/reused links, concurrent consumption, provider failure, hidden hashes and revoked-session HTTP rejection. Frontend lint/build passed.
- [ ] Hosted reset email, sign-in with new password and verification email tested by user for both roles. Verification remains optional; existing users are not blocked.
- Operations and delivery limitations: `backend/ACCOUNT-RECOVERY.md`.

## Order email evidence

- [x] Implemented buyer confirmation and artisan order emails, with one pair per artisan order and only that artisan's items/delivery details.
- [x] Durable jobs recorded in the same transaction as payment confirmation; unique order/audience index prevents duplicate callback jobs.
- [x] Background worker with leases, retries, provider idempotency keys and review status for old uncertain deliveries. Email-provider failures do not call the provider from checkout.
- [x] Disabled by default; no historic order backfill and no real emails sent during testing.
- [x] Local suite: 21 tests passed, including concurrent workers, callback deduplication, seller isolation, HTML escaping, failed sends, expiry of safe retries and transaction rollback.
- [x] Brevo account, sender verification and restricted transactional API key configured by user.
- [x] Email code deployed as 94ff8c9, enabled by user; buyer and artisan both received order emails in spam. Inbox placement still needs domain authentication and delivery monitoring.
- [ ] Verify bounce/delivery outcomes in Brevo. Database status `accepted` means the provider accepted the email, not that the inbox received it.
- Setup instructions: `backend/EMAIL-SETUP.md`.

## Refund implementation â€” 29 November 2026

- [x] Owning artisan only; confirmed/processing and payment-review orders eligible. Buyers and other sellers rejected; shipped/delivered orders rejected.
- [x] Durable one-refund-per-order request, exact server-calculated artisan amount in paise, Razorpay idempotency key and reconciliation before retries.
- [x] Pending/processed/failed refund webhook handling plus background polling. Stock returned only once on processed refunds; payment-review refunds do not create stock.
- [x] Buyer refund status, artisan reason/confirmation form and refund-status refresh. Cancelled orders cannot ship and are excluded from revenue/earnings.
- [x] Refund-processed emails to buyer/artisan use separate durable jobs from order confirmations.
- [x] Local suite: 29 tests pass, including permission checks, cancellation/shipping races, multi-artisan isolation, idempotency, reordered events, stock safety and Test Mode gating.
- [x] Deployed 70f6331; user enabled refunds and added webhook events. Hosted test order ending 751b615c: buyer/artisan show INR 600 refunded. User confirmed stock returned by one and both refund emails arrived (30 November). No gateway refund was issued during local tests.
- [ ] Live refunds remain disabled pending business/operations review. Admin review UI, after-shipping returns and item-level partial refunds remain separate follow-up work.
- Setup/operations: `backend/REFUND-SETUP.md`.

## Payment test evidence â€” 29 November 2026

- [x] Latest run: 12 local tests passed with zero skipped. Added checks for unexpired holds, paid stock never being released, repeated cleanup, multi-product rollback and duplicate late captures with stock available.
- [x] Removed development-only nodemon in favour of `node --watch server.js` (Node 22/24). Full backend dependency audit now reports zero vulnerabilities; this resolves the three warnings from the supplied Render log when deployed.

- [x] Ran `npm test` with an isolated local MongoDB replica set: 10 tests passed, zero failed or skipped. No store database or real payment gateway was used.
- [x] Existing transaction tests cover competing reservations for the last item, duplicate capture, invalid capture/amount, repeated expiry and late capture with unavailable stock.
- [x] New HTTP tests cover missing/forged/tampered webhook signatures, malformed signed JSON, capture event routing, failed-payment isolation, processing failure/retry, payment-review acknowledgement and forged browser verification. Capture is mocked in these HTTP tests; they do not certify Razorpay delivery.
- [x] Fixed repeated product rows bypassing the per-product quantity cap; normalize ObjectId case before aggregating quantities. Regression tests passed.
- [x] Webhook failure logs now omit raw error details.
- [x] Changes committed as `aa02e31`, review-branch GitHub workflow 46212265203 passed, then fast-forwarded/pushed to main. Vercel reports success and backend health is 200. Render's exact deployed commit was not independently inspected.
- [x] Basic hosted test-mode flow verified sufficiently to proceed with WhatsApp implementation. Full pre-live scenarios below remain required before real-money launch.

### Hosted payment checks still required

1. Replace exposed credentials in provider accounts and Render, revoke old credentials, then verify database access, login and image upload. Never paste secrets into chat or commit them.
2. In Razorpay TEST mode, configure `https://handart-backend.onrender.com/api/payments/webhook` for `payment.captured` and `order.paid`. Its secret must match Render's `RAZORPAY_WEBHOOK_SECRET`. Verify test keys and payment capture settings. Do not enable live payments for these checks.
3. Use an explicitly designated test product and buyer account. Complete checkout and compare Razorpay captured amount/order ID with the buyer order and artisan order. Verify stock decreases once.
4. Test failed/dismissed checkout, browser callback loss, webhook redelivery, repeated Pay, changed price and competing buyers. Confirm no duplicate confirmed orders or negative stock. After a payment failure, retry may still succeed: do not release the reservation on the first failed attempt alone.
5. For an expired reservation, verify stock returns once. For a late capture after stock sells out, verify `payment_review`; resolve the captured funds before enabling live payments.
6. Record test order IDs, webhook response statuses and outcomes without recording credentials or buyer personal data.

Provider reference: https://github.com/razorpay/markdown-docs/blob/master/webhooks/validate-test.md

## Release blockers

- [x] **Rotate released credentials.** User reports MongoDB password/JWT replacement and old Cloudinary key disabled; new credentials work for deployment, login and upload. Historical copies remain in Git; do not restore or reuse them. Independent rejection checks for every old credential were not performed.
- [ ] **Review and release the current working tree.** Include untracked application files and both package lockfiles. The prior frontend URL returned 404 and the deployed API behaved differently from this checkout. Deploy frontend and backend together to staging.
- [ ] **Set staging origins.** Configure `API_ORIGIN` on the storefront at build time and `FRONTEND_URL` on the API with the exact browser origin. Use HTTPS, set `NODE_ENV=production`, and verify cookie login, logout, profile changes and uploads on the real domains.
- [ ] **Verify MongoDB deployment.** Use a replica set capable of transactions. Confirm the unique checkout indexes exist, monitor the reservation expiry worker and test recovery after an API restart. Enable backups and perform a restore into a separate database.
- [ ] **Test Razorpay end to end in test mode.** Configure test credentials and the webhook secret on the host. Register the HTTPS webhook and test success, failure, dismissal, lost browser callback, repeated delivery, repeated Pay, changed price and two buyers paying for the last item.
- [ ] **Resolve captured payments that cannot be fulfilled.** Late captures with unavailable stock enter `payment_review`. Add an operator queue, an auditable refund/reconciliation process and a buyer-visible resolution. Verify against gateway totals before enabling live payments.
- [ ] **Load-test realistic traffic.** Exercise browsing, sign-in, cart writes, uploads and competing checkouts against isolated staging data. Measure error rate, latency, DB connections, memory and webhook delay. Size hosting against the measured results.
- [ ] **Set up operations.** Use an always-on API instance for timely reservation expiry, monitor database readiness, redact sensitive logs and alert on checkout errors, payment-review orders and failed webhook processing.
- [ ] **Run cutover checks.** Review legacy orders and old browser carts/wishlists, test existing buyer and artisan accounts, verify no data crosses account boundaries and document rollback of frontend, API and database changes.
- [ ] **Complete release QA.** Test a real phone, keyboard and screen reader. Verify product image delivery, auth recovery after an outage, a real Cloudinary upload, and end-to-end order tracking on the deployed build.

## Application follow-up

- [x] Email verification, password recovery and transactional emails implemented. Sender-domain authentication and hosted recovery acceptance remain pending (see evidence above).
- [ ] Track individual failed payment attempts and define retention for abandoned checkouts without losing payment reconciliation records.
- [ ] Complete the move to integer paise for persisted prices and earnings, including migration and reconciliation of historical orders.
- [ ] Decide and implement seller cancellation, partial refunds for multi-artisan orders, returns, disputes and seller payouts before advertising those services.
- [ ] Set shipping and invoicing rules, including any applicable taxes. Confirm who issues the invoice and how a refund adjusts it.
- [ ] Add multiple saved addresses if required. Checkout currently uses the single profile address.
- [ ] Add durable cleanup of unused Cloudinary assets with ownership/reference checks. Avoid deleting images still needed in order history.
- [ ] Measure catalog query performance at expected size; add dedicated search indexing if needed. Verify order and product pagination with more than 100 records.
- [ ] Configure shared rate limiting if the API runs on multiple instances.
- [x] FINAL FEATURE implemented locally: verified-purchase product ratings and feedback, with ownership checks, input limits, duplicate prevention and moderation/reporting design. Hosted acceptance remains pending. AI chatbot removed from scope at the user's request.
- [ ] Confirm rights to publish the reference artwork and product photography. Review the storefront navigation, product metadata, accessibility and dashboard design on staging.
- [x] CI covers lint/build, isolated replica-set tests and dependency audits.
- [ ] Add browser smoke checks to CI; existing browser checks were run locally.

## Local implementation and evidence

- [x] Guest browsing with buyer-only shopping actions; buyer landing page and artisan studio destinations.
- [x] Handwritten dashboard structure implemented with a hero, category navigation, maker story, account and cart/wishlist links.
- [x] Authenticated API transport and multipart form handling; cookie sessions, exact-origin CORS and server-side session revocation.
- [x] Account-backed cart and wishlist, paginated collection and order lists, server-rendered product detail and metadata.
- [x] Transactional stock hold, expiry worker, retry keys, capture and amount checks, and duplicate-callback handling.
- [x] Passed isolated MongoDB test for the last item, duplicate capture, non-captured and mismatched payments, expiry and a late payment with unavailable stock. Regression test: `backend/test/checkout.test.js`. Set `TEST_MONGO_URI` to an isolated test replica set to run it with `npm test` from the backend.
- [x] Database readiness endpoint, upload limits, customer-facing error handling and JSX lint coverage.

## Latest reliability changes

- [x] 2 December mobile/accessibility pass: buyer account columns and profile fields stack on narrow screens; checkout padding adapts, long text wraps, form IDs are unique, order selects have accessible names, and a keyboard skip link/reduced-motion CSS are present.
- [x] Local Edge browser checks with mocked accounts/orders at 320px, 390px and 1280px: buyer account/cart/checkout and artisan profile/orders fit the viewport. Corrected order-table fixture checked with zero browser errors; form-control label checks passed. Screenshots inspected for checkout and artisan orders. No real checkout or account writes were issued.
- [ ] Physical-phone and screen-reader testing, full guest-to-purchase and fulfilment journeys, and motion-library reduced-motion behaviour remain release checks. Horizontally scrollable navigation/orders remain design limitations.

- [x] Added bounded MongoDB readiness probes shared across concurrent health requests, no-store responses, shutdown draining and process-only liveness.
- [x] Added request IDs and redacted slow/error logs, plus `npm run ops:status` for read-only operational counts.
- [x] Read-only hosted audit on 30 November: zero payment-review orders, overdue reservations, failed/review or overdue mail/refund jobs, and negative-stock products.
- [x] User confirmed Render `/health` configured. External outage alerts were declined and remain deferred. See `backend/OPERATIONS.md`.
- [x] Free manual backup created 2 December 2026 after the user suspended Render. Actual configured database is `test` (earlier `craftstore` label was incorrect). Archive is in the operator's private local HandArtBackups folder, outside Git. Source before/after hashes matched. Isolated restore verified all 6 collections, record hashes and index definitions; no live database writes were performed.
- [x] Render resumed after backup on 2 December: direct backend and storefront-proxied health endpoints returned 200/healthy; operational audit showed no flagged queues or negative stock.
- [ ] Off-device encrypted copy and future manual backups remain operator tasks; no automated backup schedule or paid backup service enabled.

- [x] Keep the unfinished chatbot disabled; it is no longer in scope.
- [x] Bound database selection time and connection pool, handle outages with HTTP 503, and drain requests on shutdown.
- [x] Avoid treating an unavailable session service as a signed-out user on protected pages.
- [x] Redact unexpected request error logs.

- [x] GitHub Actions checks for build, JSX lint, isolated replica-set checkout tests and runtime dependency audits passed on review branch (run 46212265203).
- [x] Backend and frontend runtime dependency audits report zero vulnerabilities on 27 November 2026.

## Confirmed deployment targets

- Vercel project: handcraft; storefront: https://find-unique.vercel.app
- Render service: handart-backend; API: https://handart-backend.onrender.com
- Atlas: Project 0 / Cluster0 / test (verified configured database)
- Razorpay: Sujay Kumar Singh, Test Mode
- Production frontend API_ORIGIN: https://handart-backend.onrender.com
- Production backend FRONTEND_URL: https://find-unique.vercel.app
- Webhook endpoint: https://handart-backend.onrender.com/api/payments/webhook

## Current release validation

- [x] 3 December: 51 backend tests passed with no skips against an isolated local replica set; frontend lint and production build passed.
- [x] Mobile Edge checkout smoke test with mocked APIs: both payment choices, COD submission/consent and order-page redirect passed without browser errors.
- [ ] Hosted COD/reviews acceptance and deployment remain pending.
- [ ] Bank details, KYC completion and live-payment activation deferred at owner request; remain in Razorpay Test Mode.

## Final handover - 3 December 2026

- Release code saved in commits b1b5321 and 6faaf84 on codex/product-feedback.
- Final commission: online 10%; COD 0%. New orders only. No automatic live artisan payouts implemented.
- Latest COD/commission checks: 7 passed, none skipped; frontend lint and production build passed after the final changes. The preceding full backend run passed 51 tests.
- Deployment blocked: Git HTTPS upload failed because Windows Application Control blocked libcurl-4.dll. Nothing from this release has been confirmed deployed. Resolve Git installation/policy through the normal trusted administrator workflow; do not disable application security. Then push the review branch, verify CI, merge/deploy, and run hosted acceptance checks.
- Keep Razorpay Test Mode. Owner deferred bank/KYC completion; Route onboarding, transfer/reversal implementation and live validation remain pending.
- WhatsApp deferred; AI chatbot removed. Product feedback is implemented locally; hosted feedback testing remains pending.
- Brevo delivery reached spam in previous hosted tests; authenticated sender-domain setup remains pending.
- Manual backups remain an operator task. Further production follow-ups above remain open; this handover is not a claim that every launch requirement is complete.
- Unrelated image deletions and root package.json were not included in the release.

## Current audit - 6 December 2026

- GitHub upload succeeded after the earlier Windows error; branch codex/product-feedback at d40ea9a passed CI (run 47050785618). Merge into main and hosted acceptance remain pending.
- Latest local fixes prevent hidden-review deletion/repost bypass and reject invalid online-checkout phone/pincode before contacting the gateway.
- Backend and frontend runtime dependency audits report zero vulnerabilities.
- The owner will commit and push subsequent changes; no new commit, merge or deployment performed during this audit.

- Validation: after starting the isolated local MongoDB replica set, all 54 backend tests passed with zero skips/failures. Initial database connection failures were local test setup failures. No production database or payment writes were made.
