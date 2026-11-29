# HandArt order email setup

Provider: Brevo transactional HTTP API. No SMTP connection or paid SDK is required. Sender-account setup and real inbox delivery remain necessary before this feature is complete.

## Configure the account

1. Create a Brevo Free account and verify its login email. Complete account review if Brevo requests it. Do not buy a paid plan for this initial setup.
2. Settings → Senders, Domains & IPs → Senders → Add a sender. Set the display name to HandArt and verify an address you control. Authenticate your own domain when available. A Gmail sender may be replaced by Brevo with a compliant address; `find-unique.vercel.app` cannot be used for DNS authentication because you do not own `vercel.app`.
3. Settings → SMTP & API → API Keys → create an API key. Use an API key, not an SMTP key. Never paste the key into chat or Git.
4. Add the following variables in Render → handart-backend → Environment, and locally in backend/.env:

```dotenv
ORDER_EMAILS_ENABLED=false
BREVO_API_KEY=your-private-api-key
EMAIL_FROM_ADDRESS=your-verified-sender-address
EMAIL_FROM_NAME=HandArt
```

5. After the email code is deployed and the sender is verified, change `ORDER_EMAILS_ENABLED` to `true` and save/deploy. Keep Razorpay in Test Mode until remaining launch work is complete.
6. Create a NEW paid test order using buyer and artisan accounts whose inboxes you control. Old orders are not emailed retroactively. Check both inboxes (including spam) and Brevo's transactional logs. A failed payment or payment-review order should not send a confirmation.

## Behaviour and troubleshooting

- Each confirmed artisan order generates one buyer and one artisan email, to the account email recorded at confirmation. A multi-artisan checkout produces separate confirmations for each artisan's portion.
- Artisan emails include only that order's items, shipping name/address and delivery phone. Buyer emails include artisan name and a link to My Orders. HTML fields are escaped.
- The queue is stored in MongoDB `emailjobs`; the worker runs every 15 seconds while the API is awake. Render free-tier sleeping can delay sends. An always-on worker is needed for prompt delivery in production.
- `pending`: awaiting send/retry. `sending`: worker lease. `accepted`: Brevo accepted it (not proof of delivery). `failed`: invalid recipient, definitive provider rejection or exhausted attempts. `review`: send may have succeeded; inspect Brevo before retrying manually.
- Use read-only filters such as `{status: {$in: ['failed','review']}}` in Atlas. Job records include personal information; do not post their raw contents publicly. Logs only include job IDs and safe error codes.
- An expired worker lease reuses the same provider idempotency UUID. Uncertain attempts older than 10 minutes are held for review rather than risking duplicates after the provider's finite deduplication window. Definite quota rejections can retry later. No exactly-once inbox-delivery guarantee is claimed.
- Disabling `ORDER_EMAILS_ENABLED` pauses sending and stops new jobs. Previously queued jobs remain stored and can resume when enabled; there is no historical-order scan.
- Provider acceptance/bounce/delivery should be checked in Brevo; this initial implementation does not ingest delivery webhooks.
- Free-plan allowance is shared with other messages sent by the account. Monitor usage in Brevo. This integration does not purchase credits or upgrade the account.

## References

- https://developers.brevo.com/reference/send-transac-email
- https://developers.brevo.com/docs/heterogenous-versions-batch-emails
- https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email
- https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders
