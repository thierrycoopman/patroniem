# Cloudflare operator checklist for email login

Use a separate Worker for [invite-only staging](email-login.md) with its own D1 database and private R2 bucket. Pages and Node alternatives follow. Never point a staging build at production resources. Run `npm ci` and `npm run build` first.

## Isolated Worker

Create a private Wrangler JSON file under the ignored `.local/` directory. Replace the example identifiers. The Worker serves the compiled site and routes every API request through the application. Only use `DEMO=1` with an empty fictional staging database.

```json
{
  "name": "family-login-staging",
  "main": "../server/worker.ts",
  "compatibility_date": "2026-12-01",
  "workers_dev": true,
  "preview_urls": false,
  "assets": {
    "directory": "../dist",
    "binding": "ASSETS",
    "not_found_handling": "single-page-application",
    "run_worker_first": ["/api/*", "/sitemap.xml"]
  },
  "vars": {
    "AUTH_MODE": "magic-link",
    "SITE_ACCESS": "invite-only",
    "SITE_URL": "https://family-login-staging.example.workers.dev",
    "EMAIL_FROM": "login@notify.example.org",
    "DEMO": "1"
  },
  "send_email": [{ "name": "EMAIL", "allowed_sender_addresses": ["login@notify.example.org"] }],
  "d1_databases": [
    { "binding": "DB", "database_name": "family-login-staging", "database_id": "<database-id>" }
  ],
  "r2_buckets": [{ "binding": "MEDIA", "bucket_name": "family-login-staging", "jurisdiction": "eu" }]
}
```

Provision the sender as described below. Workers use the native binding without an API token in the application. Apply the publication migrations in the [hosting guide](hosting.md) and the authentication schema. Use the same schema on Pages. Pass one private address over standard input. Set `CLOUDFLARE_ACCOUNT_ID` and an operator `CLOUDFLARE_API_TOKEN` with D1 write access in the operator shell only. The first run without `--apply` prints the intended target. The command never sends email or changes an existing account.

```sh
node scripts/bootstrap.ts schema > .local/auth.sql
npx wrangler@4.173.1 d1 execute "$DB" --remote --file .local/auth.sql
node scripts/bootstrap.ts d1 "$DATABASE_ID" < "$ADMIN_FILE"
node scripts/bootstrap.ts d1 "$DATABASE_ID" --apply < "$ADMIN_FILE"
npx wrangler@4.173.1 deploy --config .local/staging.json --dry-run
npx wrangler@4.173.1 deploy --config .local/staging.json
```

Open `/aanmelden`, request a link and confirm. Use **Beheer → Gebruikers** to review and add readers. A signed-out request to `/api/tree` must return 401 in invite-only mode.

## Node with SMTP

For an independent installation, provide `SITE_URL` (exact HTTPS origin), `SITE_ACCESS` (`invite-only` or `public`), `EMAIL_FROM` and `SMTP_URL` in the server environment. Use `smtps://` or SMTP with STARTTLS. Run `node server/local.ts --hosted` on loopback behind an HTTPS proxy that preserves Host and overwrites X-Real-IP. Use a separate persistent working directory and restrict access to `.local/hosted`. The first start creates empty tables. Stop the server, provision a reviewed site revision in `.local/hosted/site.sqlite` and run `node scripts/bootstrap.ts sqlite .local/hosted/site.sqlite --apply < "$ADMIN_FILE"`. Restart with the same flag. This mode does not seed a family or permit the preview login. The standard `npm start` remains a local demo.

## Sender and optional Pages setup

## 1. Inventory and dry run

Use an authenticated operator machine and a private working directory. For Pages use a separate staging project and D1 database with fictional records. Skip Pages-specific commands for Workers. The commands below target the selected project's production environment, so never substitute a production project for staging during rehearsal. Keep Git integration and the existing release process.

Set `ZONE`, `ZONE_ID`, `SENDING_DOMAIN`, `PROJECT`, `DB` and `EMAIL_FROM` privately. For example, a site on `https://example.org` could send as `login@notify.example.org`. Confirm the zone uses Cloudflare DNS and the selected account owns both the sender and the Pages deployment.

```sh
npx wrangler@4.173.1 whoami
npx wrangler@4.173.1 pages project list
npx wrangler@4.173.1 d1 list
npx wrangler@4.173.1 email sending list "$ZONE" --zone-id "$ZONE_ID"
npx wrangler@4.173.1 pages download config "$PROJECT"
```

Download into an empty private directory. Compare project, branch, bindings, Access policies and existing mail DNS with the intended targets. Do not copy downloaded production configuration into the public project.

Use the [read-only preview API](https://developers.cloudflare.com/api/email-sending/subdomains/methods/preview/) with an operator credential supplied by a secret manager. Disable shell tracing. The following requires curl and jq.

```sh
set -eu
: "${ZONE_ID:?}" "${SENDING_DOMAIN:?}" "${CF_OPERATOR_TOKEN:?}"
endpoint="https://api.cloudflare.com/client/v4/zones/$ZONE_ID/email/sending/subdomains"
curl --fail-with-body --silent --show-error "$endpoint/preview" \
  -H "Authorization: Bearer $CF_OPERATOR_TOKEN" \
  -H 'Content-Type: application/json' \
  --data "$(jq -nc --arg name "$SENDING_DOMAIN" '{name:$name}')" |
  jq -e 'if .success then .result else error("Preview failed") end'
```

Stop on conflicts or unexpected DNS changes. Review bounce MX, SPF, DKIM and DMARC. Keep existing inbound mail delivery intact. Do not enable Email Routing for this task.

## 2. Provision outbound delivery

Only enable an absent, reviewed sending subdomain. Skip the first command on repeat runs. Enabling can change DNS.

```sh
npx wrangler@4.173.1 email sending enable "$SENDING_DOMAIN" --zone-id "$ZONE_ID"
npx wrangler@4.173.1 email sending settings "$SENDING_DOMAIN" --zone-id "$ZONE_ID"
npx wrangler@4.173.1 email sending dns get "$SENDING_DOMAIN" --zone-id "$ZONE_ID"
```

Check [DNS status](https://developers.cloudflare.com/api/email-sending/subdomains/dns/methods/status/) using the sending subdomain ID. Proceed only after verification. [Workers Paid](https://developers.cloudflare.com/email-service/platform/pricing/) supports unverified recipients. On Free each destination must be verified with Cloudflare separately. The application still checks its own membership list on both plans.

Use one operator-controlled mailbox for the first approved test. This command sends real email.

```sh
npx wrangler@4.173.1 email sending send --from "$EMAIL_FROM" --to "$TEST_RECIPIENT" \
  --subject "Patroniem delivery check" --text "Staging delivery test"
```

Check receipt, sender alignment and spam placement. A CLI send tests the operator credential. Separately test the application's restricted credential through the staging login flow.

## 3. Configure Pages and D1

Wrangler's Pages configuration lacks a native `send_email` field in the checked version. Use the [Email Sending REST API](https://developers.cloudflare.com/api/email-sending/methods/send/) from Pages Functions. Provision a distinct account-scoped Email Sending Write token per environment. Keep DNS, token management and deployment rights out of runtime credentials. Issuing a token via [cf or the API](https://developers.cloudflare.com/api/accounts/tokens/methods/create/) requires an existing credential with Account API Tokens Write. If unavailable, an authorized operator must bootstrap credentials separately.

- Use the existing private Pages configuration or [Pages project API](https://developers.cloudflare.com/api/pages/methods/edit/) to set server values `AUTH_MODE=magic-link`, `SITE_ACCESS=invite-only` or `public`, `SITE_URL`, `MAIL_PROVIDER=cloudflare`, `EMAIL_FROM`, and `CLOUDFLARE_ACCOUNT_ID`. Preserve existing bindings and unrelated variables. Confirm `DB` and `MEDIA` point to the correct isolated resources. Never set `DEMO=1` on a live installation.
- Store the runtime token via the interactive secret prompt below. Never pass the token as a command argument. Keep untrusted branch previews disconnected.
- Back up D1 privately and rehearse restore. Apply the shared schema above to the selected database.

```sh
npx wrangler@4.173.1 pages secret put EMAIL_API_TOKEN --project-name "$PROJECT"
```

## 4. Activate and recover

1. Keep the existing Access gate during setup. Bootstrap a named administrator using the bootstrap command. Release the reviewed build to staging. Ensure login and confirmation can run without a second Access prompt on the intended public entry points. Keep alternate hosts blocked. Verify API enforcement independently of the edge gate.
2. Test an invited and unknown address, disabled reader, admin, logout, expired link and direct media URL. Verify the reader cannot download the archive or publish. Check that the signed-out invite-only site returns no tree or family media. Confirm credentials and addresses stay out of deployment logs.
3. Rehearse rollback behind a whole-site Access gate. Revoke issued sessions and outstanding tokens, restore the previous authentication settings and build, and verify direct URLs before allowing traffic. An older build can serve the tree publicly. Keep the gate until the intended privacy policy is enforced. Retain additive tables for recovery.
4. Repeat with production-specific resources after maintainer review. Start with one administrator and a small reader pilot. Review delivery failures before larger imports. Keep a second operator recovery path and record the token rotation procedure privately.

References include [domain configuration](https://developers.cloudflare.com/email-service/configuration/domains/), [Pages commands](https://developers.cloudflare.com/workers/wrangler/commands/pages/) and [D1 commands](https://developers.cloudflare.com/workers/wrangler/commands/d1/).
