# Account recovery and email verification

Uses the existing `ORDER_EMAILS_ENABLED=true`, `BREVO_API_KEY`, verified `EMAIL_FROM_ADDRESS`, and `FRONTEND_URL` settings. No additional provider or secret is needed. The first configured frontend origin is used for links; request Host headers are never used.

- Login → Forgot your password sends a reset link to a registered account. The response is identical for unknown addresses. Ten requests per IP per 15 minutes and a database-enforced one-minute per-account cooldown limit abuse.
- Buyer My Account and artisan Studio → Profile offer a verification-email button. Verification is optional in this rollout; it does not lock out existing users or block checkout.
- Links expire after 30 minutes. Only SHA-256 token hashes are stored. Raw tokens are not saved in the order-email queue. Links use URL fragments, which the form removes from browser history after loading.
- Viewing the link does not consume it. Explicit form submission consumes it atomically. Resetting a password increments tokenVersion, revoking previous sessions, and invalidates other outstanding account links. Password changes and email changes invalidate outstanding links; email changes remove the verified state.
- Account-link emails send immediately after a generic HTTP acknowledgement. A provider failure or process restart can lose this send; users may request another link after one minute. Logs report only a generic send failure. This flow does not promise delivery or retry old secret-bearing emails. Existing order/refund email queues are unchanged.
- Brevo free-address delivery may still go to spam. Provider acceptance does not prove inbox delivery.

## Hosted checks

1. On a test account, use Forgot password. Check inbox/spam, open the link and set a new password. Confirm old password and an existing session no longer work.
2. Reuse the link: it must fail. Request a new link and verify the older link cannot be used.
3. Sign in → My Account (buyer) or Studio → Profile (artisan) → Send verification email. Open it and click Verify email. Reload the account page and check Email verified.
4. Reuse a verification link: it must fail. Verify both account roles and mobile layout.

Reference: https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html
