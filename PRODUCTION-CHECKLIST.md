# HandArt production checklist

Updated 26 November 2026. Scope: the existing HandArt storefront, buyer dashboard, artisan studio, Express API and MongoDB. A checked local test does not certify a deployed service.

## Release blockers

- [ ] **Rotate released credentials.** Replace the MongoDB password, JWT signing key, Cloudinary secret and any payment keys included in published history. Update the host, invalidate old credentials and verify old credentials no longer work. The README was redacted and the local environment file was removed from the Git index. Historical copies still exist.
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

- [ ] Add email verification, password recovery and transactional emails for buyers and artisans. Configure a sender domain and test delivery and expiry.
- [ ] Track individual failed payment attempts and define retention for abandoned checkouts without losing payment reconciliation records.
- [ ] Complete the move to integer paise for persisted prices and earnings, including migration and reconciliation of historical orders.
- [ ] Decide and implement seller cancellation, partial refunds for multi-artisan orders, returns, disputes and seller payouts before advertising those services.
- [ ] Set shipping and invoicing rules, including any applicable taxes. Confirm who issues the invoice and how a refund adjusts it.
- [ ] Add multiple saved addresses if required. Checkout currently uses the single profile address.
- [ ] Add durable cleanup of unused Cloudinary assets with ownership/reference checks. Avoid deleting images still needed in order history.
- [ ] Measure catalog query performance at expected size; add dedicated search indexing if needed. Verify order and product pagination with more than 100 records.
- [ ] Configure shared rate limiting if the API runs on multiple instances. Add provider spending limits before enabling AI responses.
- [ ] Configure the optional model endpoint, model and API key for the shopping assistant, review privacy handling and evaluate answers against catalog data. Without a model provider the assistant searches the catalog.
- [ ] Confirm rights to publish the reference artwork and product photography. Review the storefront navigation, product metadata, accessibility and dashboard design on staging.
- [ ] Automate release checks in CI, including an isolated MongoDB replica set, browser smoke tests and dependency audits.

## Local implementation and evidence

- [x] Guest browsing with buyer-only shopping actions; buyer landing page and artisan studio destinations.
- [x] Handwritten dashboard structure implemented with a hero, category navigation, maker story, account and cart/wishlist links.
- [x] Authenticated API transport and multipart form handling; cookie sessions, exact-origin CORS and server-side session revocation.
- [x] Account-backed cart and wishlist, paginated collection and order lists, server-rendered product detail and metadata.
- [x] Transactional stock hold, expiry worker, retry keys, capture and amount checks, and duplicate-callback handling.
- [x] Passed isolated MongoDB test for the last item, duplicate capture, non-captured and mismatched payments, expiry and a late payment with unavailable stock. Regression test: `backend/test/checkout.test.js`. Set `TEST_MONGO_URI` to an isolated test replica set to run it with `npm test` from the backend.
- [x] Database readiness endpoint, upload limits, customer-facing error handling and JSX lint coverage.

## Latest reliability changes

- [x] Temporarily hide the unfinished chatbot until the final task.
- [x] Bound database selection time and connection pool, handle outages with HTTP 503, and drain requests on shutdown.
- [x] Avoid treating an unavailable session service as a signed-out user on protected pages.
- [x] Redact unexpected request error logs.

- [x] Added GitHub Actions checks for build, JSX lint, isolated replica-set checkout tests and runtime dependency audits. Workflow execution on GitHub remains pending.
- [x] Backend and frontend runtime dependency audits report zero vulnerabilities on 27 November 2026.

## Confirmed deployment targets

- Vercel project: handcraft; storefront: https://find-unique.vercel.app
- Render service: handart-backend; API: https://handart-backend.onrender.com
- Atlas: Project 0 / Cluster0 / craftstore
- Razorpay: Sujay Kumar Singh, Test Mode
- Production frontend API_ORIGIN: https://handart-backend.onrender.com
- Production backend FRONTEND_URL: https://find-unique.vercel.app
- Webhook endpoint: https://handart-backend.onrender.com/api/payments/webhook
