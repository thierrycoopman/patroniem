# Invite-only email login

Staging implementation and review checklist. See the [operator instructions](email-login-cloudflare.md) for deployment. Email login is opt-in. Existing Pages installations retain Cloudflare Access and the local preview retains its demo sign-in.

The first version supports pasted lists and disabling readers. Optional file import, welcome campaigns, editor roles and account recovery UI remain future work. There is no public registration.

## First release

An administrator adds selected readers. Each reader requests a short-lived sign-in link on demand. No public registration. Start with two roles, reader and administrator. Defer editors and additional family-only records until the publication policy has separate review.

Support two explicit site policies. Preserve today's public behaviour on upgrades. For an invitation-only installation, require a session even for the published tree. Use the same reviewed publication projection in both modes. Signing in never reveals additional facts about living, unknown, withdrawn or restricted people.

| Resource                                                               | Public site guest | Invite-only guest | Reader | Administrator |
| ---------------------------------------------------------------------- | ----------------- | ----------------- | ------ | ------------- |
| Sign-in, confirmation, session status                                  | Yes               | Yes               | Yes    | Yes           |
| Published tree, approved media, submit correction                      | Yes               | No                | Yes    | Yes           |
| Drafts, preview, history, editing, publication, inbox                  | No                | No                | No     | Yes           |
| Private media, workshop API, backups, enabled archive, user management | No                | No                | No     | Yes           |

Keep the sign-in shell independent of family data. In invite-only mode, resolve the session before fetching the tree in `src/main.tsx`. Gate the corresponding APIs even if the UI is bypassed. Audit static assets and old caches before changing an existing public installation to private. Previously downloaded files cannot be recalled.

## Implementation contracts

- **Identity.** Resolve a guest or a principal with a stable user ID and current role on every request. Derive permissions server-side. Replace the broad boolean in `server/api.ts`, `server/media.ts`, `server/corrections.ts` and both adapters. Audit the forced-public tree path, archive and workshop separately. A reader must never satisfy an administrator check.
- **Deployment.** Select one identity method per environment. Preserve existing Access JWT verification for Access installations. Require explicit magic-link configuration and a trusted HTTPS origin. Fail closed on missing settings, unknown hosts or unavailable storage. Never infer privileges from site YAML, request headers, email domain or an empty database.
- **Storage.** Use the shared idempotent schema in `server/auth-schema.ts` on D1 and Node. Add users (unique normalized email, role, invited/active/disabled state, timestamps), login tokens and sessions (unique digest, user ID, expiry, consumed or revoked time), and bounded rate-limit counters. Index expiry and user lookups. Keep these out of genealogy snapshots, imports and ZIPs. Test upgrades from an existing preview and a fresh install.
- **Bootstrap.** Provide a private operator command to create the first administrator only if none exists, with explicit database selection and a dry run. Read the address from protected input. Block removal of the last active administrator. Document audited recovery via operator database access. Never promote the first web visitor.
- **Adapters.** Shared handlers use Web Request/Response, Web Crypto, an injected clock, an auth store and a mail sender. Workers use a native sending binding and Pages uses HTTPS delivery via server-side fetch. Provide a Node SMTP adapter for independent installations and an in-memory capture adapter for tests. Keep provider credentials out of browser bundles. No Cloudflare account required for local development.
- **Local preview.** Keep `npm start` and Vite loopback-only with fictional data. Use the explicit Node `--hosted` mode with persistent SQLite, trusted origin, HTTPS proxy guidance and no auto-seed or demo login. The hosted bridge carries Cookie, Origin and response Set-Cookie. Never expose the preview server as production.

## Sign-in flow

1. Serve `/aanmelden` and a dedicated confirmation screen outside the tree-loading component. Use Dutch catalogue strings. Offer a fresh link after expiry and return to a fixed local destination after login.
2. `POST /api/auth/request` accepts one address. Check origin, normalize consistently, rate-limit by source and address, and use the same response and comparable timing for unknown, disabled, throttled and accepted requests. Start with five messages per address per 15 minutes and 20 per day plus a source limit. Use a trusted platform source address. Never accept arbitrary forwarded headers.
3. For an invited or active account, generate 32 random bytes, persist only a SHA-256 digest and expire after 15 minutes. Build the link from the configured origin. Put the secret in a URL fragment, remove it from browser history immediately and keep it in memory until confirmation. Avoid third-party scripts, referrers, caches and token logging. Send a single-recipient text and HTML message. Handle suppression and rejection explicitly. A failed send must leave the previous working link usable.
4. Opening the link performs no mutation. A button submits the secret to `POST /api/auth/verify`. Check origin and current user status, consume once with a conditional database write, activate the invited reader and issue a new opaque session. Concurrent attempts must yield at most one session. Invalidate outstanding links after successful sign-in.
5. Store a digest server-side. Use a host-only `__Host-` cookie with Secure, HttpOnly, SameSite=Lax and Path=/, expiring after seven days. Recheck user state on every request. Return minimal role information from `GET /api/session`. Require same-origin mutations. On `DELETE /api/session`, revoke the session, expire the cookie and clear private client state. Disabling an account revokes all sessions and links. Expire old rows with a bounded cleanup job.

## Bulk registration in Beheer

1. Under **Gebruikers**, label a textarea **Eén e-mailadres per regel**. Accept paste first. Copy text from a UTF-8 file into the same field. Cap input at 32 KiB and 100 nonblank rows before parsing. No file storage, spreadsheets or names required.
2. **Lijst controleren** calls administrator-only `POST /api/users/bulk` in preview mode. Trim whitespace, handle BOM, blank lines and CRLF, and use the login normalization rule (case-insensitive, preserve dots and plus tags). Show row numbers for new, invalid, duplicate, invited, active and disabled addresses. Preview has no side effects.
3. **N familieleden toevoegen** submits only the reviewed new addresses. Recheck authorization, origin, size, syntax and membership. Insert readers only, with a unique email constraint and conflict-ignore. Return actual added and skipped counts. Never upgrade, reactivate or overwrite anyone. A retry or competing import is safe. Clear the textarea after success. No addresses in logs, analytics or browser storage.
4. Added readers can immediately request a link. Send no mail on import. A future release may offer a separate, explicit welcome action with a recipient count, one message per recipient, retryable failures and a stable link to `/aanmelden`. Never distribute a batch of expiring login tokens. Provide an administrator-only list and disable action. Manage administrator grants separately.

Acceptance fixture using fictional input

```text
reader@example.org
 READER@example.org
bad-address
reader+branch@example.org
disabled@example.org
```

With only the last address already disabled, preview reports two new, one duplicate, one invalid and one disabled. Confirm adds two readers, sends zero messages and leaves the disabled account unchanged. Repeating adds zero.

## Verification

Run `npm run check`, `npm test`, `npm run build`, `uv run scripts/check-examples.py`, Playwright and `git diff --check`. The browser test uses simulated membership responses. Repeat on isolated staging with fictional users and records. Verify direct URLs before and after logout and revocation, concurrent confirmation, alternate hosts, hidden links and media, and provider rejection. Test a clean Node installation using the intended SMTP server before deployment. Review privacy, migration and rollback independently before release.
