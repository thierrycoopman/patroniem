# Hosting Patroniem on Cloudflare Pages

Cloudflare Pages with Access is the supported production deployment. The Node 26+ adapter uses `node:sqlite` and binds to loopback for local preview with fictional data. Keep that preview on the operator's computer. [Local setup](../../README.md#try-the-preview)

Review the [search audit and cutover checklist](search.md) before planning public access. All installations ship with indexing disabled.

## Prepare the project and its environments

1. Grant the Cloudflare GitHub App access to the repository. Create a Pages project with the repository root, Node 26 (from `.nvmrc`), `npm run build` as the build command and `dist` as the output directory. If preview or production sets `NODE_VERSION`, update it to 26 as well. The Pages Functions compatibility date is independent of the Node build version. Use a protected release branch and restrict data-bearing previews to trusted changes. [Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/) · [Branch controls](https://developers.cloudflare.com/pages/configuration/branch-build-controls/)
2. Give production and staging their own D1 databases bound as `DB` and private R2 buckets bound as `MEDIA`. Keep R2 public access disabled. Set bindings in the Pages dashboard, or start with [wrangler.example.jsonc](../../wrangler.example.jsonc) in the operator's private checkout. Replace its example project, database and bucket values. When using Wrangler for deployment, keep preview binding overrides explicit and review the file as the source of truth for Pages configuration. Keep installation settings and credentials out of Git. [Bindings](https://developers.cloudflare.com/pages/functions/bindings/) · [Wrangler configuration](https://developers.cloudflare.com/pages/functions/wrangler-configuration/)
3. Protect staging before exposing it. Enable the Pages preview Access policy and restrict staging to authorised operators. Apply equivalent protection to any staging custom hostname. That preview policy covers the generated preview URLs. Check the project hostname and custom hostnames separately. Use `DEMO=1` only with isolated fictional data. [Preview deployment access](https://developers.cloudflare.com/pages/configuration/preview-deployments/#customize-preview-deployments-access)

Cloudflare documents a limit of five Pages projects per repository. Operators who reach the limit or need an independent release cadence can track a downstream fork or private mirror containing code alone. [Multiple Pages projects](https://developers.cloudflare.com/pages/configuration/monorepos/)

## Apply the D1 migrations

Apply all four [versioned migrations](../../migrations) in order on an empty staging database first. For an existing installation, take a private database backup, inspect the migration history, and rehearse the upgrade on an isolated copy. The migrations provision revisions and the correction inbox, archive chunks and manifests, actor attribution, and the public media index and its state. In particular, migration 0003 adds the actor column to existing revisions. Verify that manually managed databases agree with the migration history before applying it.

Use the local command against a configured local binding. For a remote staging rehearsal, replace the example database name with the configured staging database and verify the binding before applying. Select the corresponding Wrangler environment when using a named override. Apply the same migrations to production before promoting the build. [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/) · [Wrangler commands](https://developers.cloudflare.com/d1/cli-commands/)

```sh
npx wrangler d1 migrations apply DB --local
npx wrangler d1 migrations apply patroniem-staging --remote
```

A missing database or an unseeded production database fails closed. Arrange production's initial approved revision through the operator's private migration process. The demonstration setting seeds a fictional revision when the demo installation is empty.

The upgrade preserves a legacy takedown when the latest pre-attribution draft set a live-approved source or story to unapproved. The new draft represents that takedown as a withdrawal. After migration, clearing ordinary approval changes the draft and publication activates it. Use **Meteen offline halen** to withdraw an eligible record from the live tree immediately. R2 guest access uses an index of the resulting public media keys. The first guest media read can rebuild a legacy index, and revision writes update it with the corresponding visibility changes. Existing plain JSON revisions remain readable. The stored compressed representation is capped at 1.8 MB.

## Configure Access and public routes

Use a public visitor hostname and a separate staff hostname pointing to the same Pages project. Protect the whole staff hostname with one Access application so its requests carry the same audience across the editor, preview and API paths. Send staff the protected URL for **Beheer**. Guest media reads and correction submissions use the visitor hostname. Staff requests to those same API paths require the signed Access assertion for private reads, uploads and moderation. Keep the staff paths under the Access application so the assertion is available. [Access application paths](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/) · [Access public paths](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/#make-specific-paths-public)

Configure the Pages Function environment with these settings.

| Setting         | Meaning                                                                                                                                                                                         |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ACCESS_ISSUER` | `https://<team>.cloudflareaccess.com` without a trailing slash.                                                                                                                                 |
| `ACCESS_AUD`    | The Application Audience tag from the staff Access application.                                                                                                                                 |
| `ADMIN_EMAILS`  | Comma-separated accounts that can publish, restore versions and backups, moderate corrections and access the private archive.                                                                   |
| `EDITOR_EMAILS` | Optional comma-separated accounts that can prepare drafts, upload media, preview and tighten existing visibility restrictions. An administrator reviews any change that widens live visibility. |

The Function verifies the signed `Cf-Access-Jwt-Assertion` header and uses the email allowlists to decide the role. Configure the Access policy and the allowlists for each environment. Verify both user roles, logout and denied access through the project and preview hostnames as well as the intended custom hostnames. [Access JWTs and audience](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)

[public/_routes.json](../../public/_routes.json) sends `/api`, `/api/*` and `/sitemap.xml` to Pages Functions. The sitemap handler returns 404. The build serves the application and fingerprinted assets through Pages, and the authenticated workshop handler reads its HTML template from an internal asset. [public/_headers](../../public/_headers) sets the content security policy, caching and other security headers for static responses. The Function supplies its own headers for API responses. Keep shared proxies from caching the tree, media, private API or draft preview responses. [Pages routing](https://developers.cloudflare.com/pages/functions/routing/) · [Pages headers](https://developers.cloudflare.com/pages/configuration/headers/)

Set a Cloudflare WAF rate limiting rule for correction submissions on the visitor zone. Match `POST /api/corrections` where the plan supports method matching. On a path-only plan, test how the rule affects moderation on the staff hostname. Choose thresholds using staging traffic and confirm that ordinary submissions still reach the inbox. Review reachability through alternate hostnames when applying the rule. The app also caps individual submissions and the pending inbox. [Rate limiting rules](https://developers.cloudflare.com/waf/rate-limiting-rules/) · [Pages alternate hostnames](https://developers.cloudflare.com/pages/platform/known-issues/)

## Optional email login

See [invite-only access](email-login.md) and the [operator checklist](email-login-cloudflare.md) for staging on Pages, Workers or hosted Node. Apply the publication migrations above and the additive login schema before enabling email login. Cloudflare Access remains the default for existing Pages installations. The email account list has reader and administrator roles. The Access allowlists support editors as well as administrators.

## Load an optional private research archive

Apply the archive migration and use the packager from a trusted private workspace. It validates one original GEDCOM file up to 64 MiB, preserves the original bytes, verifies the gzip round trip against SHA-256, and writes D1-ready SQL with 70 KiB gzip parts. The manifest is emitted after the numbered chunks. A new digest becomes active when its manifest is imported. Reapplying an import for a completed digest preserves its chunks and activation date. Retrying an incomplete import replaces orphan chunks for that digest. The packager creates a new file with owner-only permissions on filesystems that support them. Keep both inputs and outputs out of Git, logs and support tickets. [Archive packager](../../scripts/pack-archive.ts)

Use paths under the private workspace. The following example packages and imports fictional data into the configured local database.

```sh
node scripts/pack-archive.ts private/example.ged private/example-archive.sql
npx wrangler d1 execute DB --local --file private/example-archive.sql
```

For a remote import use `npx wrangler d1 execute <DATABASE> --remote --file <FILE>` with the verified target database and private file. Rehearse on isolated staging first and run one archive import at a time. Each chunk statement fits within D1's 100,000-byte SQL statement limit. Patroniem reads one manifest and fetches chunks in groups of eight. Include the manifest read when sizing an archive against D1's per-request query cap. At 70 KiB per chunk, roughly 26 MiB of compressed data already consumes almost the entire 50-query Free allowance. Test loading the archive at the target plan and size. [D1 import](https://developers.cloudflare.com/d1/best-practices/import-export-data/) · [D1 limits](https://developers.cloudflare.com/d1/platform/limits/)

Verify which manifest is active on the database you just imported into. Compare its digest to the SHA-256 of the original GEDCOM before opening the archive in staging. For remote verification, use the same verified database and replace `--local` with `--remote`.

```sh
npx wrangler d1 execute DB --local --command "SELECT digest, parts, bytes, created FROM archive_manifest ORDER BY created DESC, digest LIMIT 1"
```

Reimporting a completed digest preserves its original activation. To recover an earlier archive, rehearse a D1 restore on an isolated copy or review a targeted manifest change with the operator before applying it.

Set `PRIVATE_ARCHIVE=1` only on the intended environment. An administrator can open it in the workshop or include the original in a backup. This sends the complete original file to the browser, including living people. Use trusted devices. **Downloaden voor offline gebruik** returns the standalone tool without archive data. The workshop works on a local copy and its edits do not change the stored original.

## Rehearse publication, backup and rollback

- Give an editor and administrator separate fictional accounts. Confirm editor drafts stay private, the administrator can publish, and a guest sees only the live projection. Withdraw one source with an attachment and check the visitor tree and direct media URL with a signed-out browser.
- Verify uploads, image derivatives and an approved PDF. The application stores files under content hashes in the private R2 bucket. The public media index gates guest delivery and the editor links uploads to records. Removing a reference leaves the stored object and older revisions available to authorised operators. Account for orphan uploads in retention planning.
- Download a private editorial ZIP and restore it in staging. It carries the saved draft as `concept.json`, readable YAML and Markdown, and linked media. When enabled for an administrator, it can also include the original GEDCOM. The ZIP is unencrypted. A restore validates the snapshot and media, creates a new draft and retains current restrictions. Keep a database backup for revision history, attribution, corrections and archive tables and a separate copy of the R2 objects. [D1 export and recovery](https://developers.cloudflare.com/d1/best-practices/import-export-data/)
- Record the tested Pages deployment and its required migrations. Roll back to a previously tested production deployment with compatible revision and withdrawal behaviour. Pages rollback switches code independently of D1 and R2. Exercise data recovery separately on copies before changing production bindings. [Pages rollbacks](https://developers.cloudflare.com/pages/configuration/rollbacks/)

The public tree is a complete projected response. Larger archives and installations need a rehearsal for Worker limits, transfer time, editorial backup size and restoration. Review free text, scans and rights before publication. Keep the approval and recovery records in the operator's private workspace.
