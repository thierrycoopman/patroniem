# Hosting the preview

One Pages project per family can track an upstream Git repository. The operator owns the project settings, release policy, data, domains and Access policies in Cloudflare. The repository provides the application, a portable build and a Pages Functions adapter. No CI deploy token or per-installation configuration belongs here.

## Git and environments

Grant the Cloudflare GitHub App access to the selected repository. In Pages use Git integration, the repository root, Node 24, build command `npm run build` and output `dist`. Set the compatibility date in Cloudflare. Use a protected release branch for production. Limit preview builds to a trusted integration branch. Exclude untrusted PRs from data-bearing builds. Protect staging before exposing it. Disable automatic production releases until acceptance. Each instance can independently decide when to promote a reviewed revision.

Cloudflare documents a limit of five Pages projects per repository. Use a downstream fork or private mirror when an operator needs an independent release cadence, lacks access to upstream, or reaches the project limit. Keep the fork free of family data. [Git integration](https://developers.cloudflare.com/pages/configuration/git-integration/) · [Multiple projects](https://developers.cloudflare.com/pages/configuration/monorepos/) · [Branch controls](https://developers.cloudflare.com/pages/configuration/branch-build-controls/)

## Preview runtime

Create a separate D1 database for each environment and bind each as `DB`. Provision the following schema in each database. Set `DEMO=1` only for an isolated fictional preview. The first request will seed that empty database. A missing database or an unseeded production database fails closed.

```sql
CREATE TABLE IF NOT EXISTS versions (
  id INTEGER PRIMARY KEY, label TEXT, date TEXT, live INTEGER, data TEXT
);
CREATE TABLE IF NOT EXISTS inbox (
  id TEXT PRIMARY KEY, date TEXT, personId TEXT, kind TEXT, text TEXT
);
```

Use Cloudflare Access for the preview hostname and all administration entry points. Set `ACCESS_ISSUER` to the team's HTTPS origin without a trailing slash, `ACCESS_AUD` to the Access application audience and `ADMIN_EMAILS` to a comma-separated allowlist. The adapter verifies the signed assertion. The local preview login is only in the Node adapter. Verify alternate hostnames, protected API routes and logout on each installation. [D1 bindings](https://developers.cloudflare.com/pages/functions/bindings/)

## Limits before a live family site

The preview uses small JSON revisions with a 1.8 MB D1 guard, a single administrator role and a full public tree response. Large archives need indexed storage, paginated queries, independent media storage, background import processing and tested backups. Images added in the preview are resized derivatives. Retain originals separately. Configure moderation rate limits, disclosure review, retention and editor permissions before collecting real submissions. Complete privacy and restore rehearsals before a domain switch.

## Optional private research archive

For a protected installation, set `PRIVATE_ARCHIVE=1` only in the environment with the private database. The administrator opens the latest archive from the workshop. The browser receives the entire file, including living people. Use trusted devices and close the tab after use. Exported files remain on the device. Workshop changes do not update the stored original or publish records.

```sql
CREATE TABLE IF NOT EXISTS archive_chunks (
  digest TEXT, part INTEGER, payload TEXT NOT NULL, PRIMARY KEY(digest,part)
);
CREATE TABLE IF NOT EXISTS archive_manifest (
  digest TEXT PRIMARY KEY, people INTEGER, families INTEGER, parts INTEGER, bytes INTEGER, created TEXT
);
```

Hash the original bytes with SHA-256 (lowercase hexadecimal), gzip the file once, split the compressed bytes into small chunks and base64 encode each independently. Number parts from zero. Verify the reassembled file before inserting its manifest with an ISO UTC timestamp. Keep all source files and database exports outside Git. Only the authenticated workshop endpoint reads these tables. The offline download contains no archive.

Large D1 revisions use gzip and base64 with a `gzip:` prefix. Existing plain JSON rows remain readable. Deploy a compatible reader before importing a compressed snapshot, and retain a tested backup before rolling back software. The 1.8 MB limit applies to the stored representation. The browser still loads the full visitor projection.

## Media and editorial backups

Bind a separate private R2 bucket as `MEDIA` for each Pages environment. Do not enable a public bucket URL or custom domain. The local adapter stores objects under `.local/media`. Objects use content hashes and are immutable by convention. The upload handler accepts authenticated same-origin requests for JPEG, PNG, WebP or PDF up to 25 MB per file. Image previews are resized in the editor. A reviewed PDF is distributed as a whole download. Verify ownership and sensitive content before approval. Private files are served only through authenticated routes. Guest delivery requires a live, approved source and a matching current attachment. Removing a reference does not erase stored bytes or older revisions. Account for orphaned uploads and version retention in your deletion policy.

The ZIP contains a versioned `concept.json` snapshot for restoration and separate human-readable exports. Restore uses the snapshot and verifies referenced media hashes. Use a trusted archive from the same site, with an unchanged site title. Restore creates a draft and revokes source and article approval. It does not import the private GEDCOM into the archive tables. The GEDCOM copy is the original input and excludes subsequent edits. Preserve D1 backups separately for history, the archive, and the moderation inbox. Browser memory, transfer time and the compressed revision limit constrain large installations.

## Optional email login

For staging, see [invite-only access](email-login.md) and the [operator checklist](email-login-cloudflare.md). Email login supports Workers, Pages and Node. Leave the existing Access settings in place on installations that have not opted in.
