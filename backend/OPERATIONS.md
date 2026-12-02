# HandArt monitoring and recovery

## Health and error checks

In Render → handart-backend → Settings → Health Checks, set the path to `/health`.
The endpoint returns 200 only when MongoDB responds, and 503 when unavailable or shutting down. Probes are shared and cached for five seconds; each database probe has a two-second deadline. `/api/health` serves the same check through the frontend proxy. `/live` only checks that the process responds and must not replace readiness monitoring.

Error/slow-request logs contain a generated request ID, static route group, HTTP status and duration. They deliberately omit request URLs, bodies, cookies and query strings. A 500 response includes the same request ID for support. Search Render logs for `request_failed` or `request_slow` and the request ID.

An external uptime monitor is not yet configured. Configure an HTTPS monitor for the backend `/health` and storefront `/api/health` and send outage/recovery alerts to the owner's verified email. Test an alert before marking monitoring complete. Render health checks alone are not an external alert service.

Render Free instances sleep after inactivity. Sleeping also pauses reservation, email and refund workers. Monitoring does not guarantee availability or timely background processing; always-on hosting remains a pre-live requirement. No hosting purchase has been made.

## Read-only queue audit

From the backend directory with the existing local environment configured:

```powershell
npm run ops:status
```

Exit 0 = no flagged items, 2 = operator review required, 1 = audit could not run. Only counts are printed. It checks payment-review orders, reservations overdue by two minutes, failed/review email and refund jobs, jobs overdue by fifteen minutes and negative stock. This is a point-in-time check, not proof of all financial consistency. Run after a deployment/restart and investigate nonzero counts. Do not create replacement refunds to clear a warning. Check the original gateway record first.

## M0 manual backup — first restore test passed 2 December 2026

The first manual archive is `C:\Users\DELL\AppData\Local\HandArtBackups\handart-test-2026-12-02T16-41-35-028Z.archive.gz`, with a neighbouring manifest containing SHA-256 and restore checks. This directory has access restricted to the current Windows user; gzip is compression, not encryption. No off-device copy has been made. MongoDB Database Tools 100.20.1 are installed under `%LOCALAPPDATA%\HandArtTools`.

The actual database configured by the application is **test**, not the historical craftstore label. Use `--db=test` and `--nsInclude="test.*" --nsFrom="test.*"` for subsequent backups/restores. The user suspended Render for the copy. All 6 collections (5 checkouts, 4 email jobs, 5 orders, 2 products, 1 refund, 5 users), complete record hashes and index definitions matched after restoring to an isolated loopback-only MongoDB instance on port 27140. The restored database was dropped and that local instance stopped. Confirm Render has resumed before leaving the maintenance window.

The examples below are historical templates: substitute the actual database `test` and private local paths, rather than assuming the `craftstore` name.

The user confirmed Free/M0 on 30 November 2026. Atlas offers an optional billed M0 backup private preview for some accounts. No paid subscription has been enabled. If unavailable or unwanted, use MongoDB Database Tools (`mongodump` and `mongorestore`), not JSON export. Those tools were not found in the current shell PATH.

Store archives outside the Git repository and outside Render's ephemeral filesystem, on encrypted storage with access restricted to the operator. Backups contain customer data and password hashes. Keep at least one encrypted copy off the application host. Do not paste URIs into chat or commit credential files.

1. Install official MongoDB Database Tools and verify `mongodump --version` and `mongorestore --version`.
2. Use a dedicated read-only database account for backups. Create a private YAML config outside the repository containing its `uri` connection string; restrict the file permissions to the operator. Pass it using `--config`, not a password-bearing command-line argument.
3. A normal M0 dump is not a consistent cross-collection snapshot while orders are changing. Before a baseline dump, arrange a maintenance window that stops all writers (API, workers, manual edits) and allows in-flight operations to finish. Do not silently stop the live shop to make a dump. Reconcile gateway events afterward. For continuous real orders, prefer an Atlas-managed backup offering with the required consistency/recovery guarantees.
4. Example only, after preparing paths and the maintenance window:

```powershell
mongodump --config="C:\HandArtPrivate\backup.yml" --db=craftstore --gzip --archive="C:\HandArtBackups\craftstore-YYYYMMDD-HHMM.archive.gz"
Get-FileHash -LiteralPath "C:\HandArtBackups\craftstore-YYYYMMDD-HHMM.archive.gz" -Algorithm SHA256
```

5. Validate in a fresh isolated local database. Never restore over `craftstore`. Start an isolated local MongoDB instance on port 27139, and use a unique namespace that does not already exist:

```powershell
mongorestore --uri="mongodb://127.0.0.1:27139/?directConnection=true" --gzip --archive="C:\HandArtBackups\craftstore-YYYYMMDD-HHMM.archive.gz" --nsInclude="craftstore.*" --nsFrom="craftstore.*" --nsTo="handart_restore_YYYYMMDDHHMM.*" --stopOnError
```

6. Compare collection counts and unique indexes; inspect order totals, checkout states and product stock. Keep email/refund workers and external provider calls disabled on restored data. Do not start the application against a restored production database with real provider credentials.
7. Record checksum, timestamp, tool/server versions, restore destination and outcome. Only a successful restore test completes backup setup. A daily backup gives a potential loss window of roughly a day; decide an acceptable recovery point/time before taking real orders. Automated scheduling, retention and encrypted off-host storage are not yet configured.

References:
- https://render.com/docs/health-checks
- https://render.com/docs/free
- https://www.mongodb.com/docs/atlas/backup-restore-cluster/
- https://www.mongodb.com/docs/database-tools/mongodump/
- https://www.mongodb.com/docs/database-tools/mongorestore/
