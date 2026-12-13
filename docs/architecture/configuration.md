# A website described in YAML

Patroniem stores two versioned configuration documents in the private draft. Editors update the site through forms and can edit or download the corresponding YAML under **Beheer → Website → Geavanceerd**. The private import profile can suggest how to interpret a GEDCOM export. Published pages receive the validated site settings they need.

| Owner task                                       | Document and behaviour                                                                                                               |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Change name or colours                           | [Site YAML](../../examples/site/site.yaml) sets the name and theme. The preview interface uses Dutch.                                |
| Rearrange links, change the homepage, add a page | Navigation targets built-in routes or page IDs. Pages order approved story and collection references. Content stays in the database. |
| Change family charts                             | Opening depth ranges from one to four. Chart settings also control the mobile default and portrait preference.                       |
| Present collections                              | Stable collection IDs, titles and layouts control presentation. Membership, rights, files and captions stay in storage.              |
| Describe an exporter's conventions               | [Import YAML](../../examples/site/import.yaml) proposes interpretations and matching hints. It stays private.                        |

## One editing path

1. **Beheer → Website.** The site editor validates the same model whether values come from the forms or from YAML. The editor patches changed leaves in the original YAML syntax tree and preserves comments and styles where nodes remain. The import profile saves separately when its text changes.
2. **Controleren.** Accept a single bounded UTF-8 YAML 1.2 document with JSON-compatible values. Reject duplicate keys, aliases, merges, explicit tags, non-string keys, reserved object keys, non-finite numbers and excessive depth before constructing application objects. Validate with the pinned [site](../../schemas/site.v1.schema.json) or [import](../../schemas/import.v1.schema.json) schema. [YAML 1.2.2](https://yaml.org/spec/1.2.2/) · [JSON Schema 2020-12](https://json-schema.org/draft/2020-12)
3. **Application checks.** Check unique IDs, local navigation and references, circular ancestry and page links, rule paths and payloads, and overlapping rules. A profile can suggest facts and matches. The import review keeps a current matching baseline and a compact history for repeated imports.
4. **Voorbeeld bekijken.** Preview the saved draft through the same public projection that visitors use. The authenticated preview includes the draft's safe, approved content. Keep names and sensitive material in free text or images under editorial review.
5. **Publiceren.** An administrator publishes a validated revision. A stale base revision produces a conflict and leaves the newer editor changes in place. History records the actor and time for new changes. Restoring an older revision creates a new draft and reapplies current privacy restrictions.

A Git-managed editing mode, configuration migrations reviewed as diffs, and field-level conflict review remain roadmap items. [Roadmap](../roadmap.md)

## Publication and withdrawal

Approval records a source or story's eligibility for a future publication. Changing `approved` in the draft takes effect on the published revision when an administrator publishes. **Meteen offline halen** records `withdrawn` and removes the person, source or story and its affected links from the live projection immediately. Current privacy restrictions also limit the live view around living and unknown people, private records and withdrawn or replaced media.

For a legacy installation, the upgrade preserves a prior takedown where the latest pre-attribution draft unapproved material still approved in its live revision. A restore keeps such takedowns and current restrictions, while resetting approval on the restored draft. A backup or withdrawal retains historical records and private media in storage. Operators handle removal from storage and personal retention according to their own policy. [Hosting and migrations](hosting.md#apply-the-d1-migrations)

## Version 1 validation

The site, import and article schemas compile at build time to JavaScript functions. The editor runs checks without runtime code generation. The example checker runs the same schema and site-reference checks against fictional records.

Article dates are empty or real Gregorian calendar dates in `YYYY-MM-DD` form. Import rules for names and occupations apply to person fields. GEDCOM 7 profiles accept UTF-8 or automatic detection.

## Branch directory

The short masthead uses `brand` with `title` as fallback. The optional `introduction` field on a site or page is plain text. The ordered `branches` list supplies stable IDs, titles, places and optional descriptions and starting person IDs. The first three cards appear on the home page. Each visible person's `branches` array supplies memberships. Branches may overlap. The publication projection removes unavailable starting IDs and filters memberships to configured branches. Free text must be reviewed separately. Use the menu keys `branches`, `statistics` and `search` for direct access.

## Editorial documents

The site schema defines ordered page blocks and optional homepage highlights. The editor uses [block definitions](../../src/blocks.ts) and local, stable identifiers. Person blocks include profiles, families, trees, timelines and relationships. A text or quote block stores literal text in `ref`. The latest-articles block uses an optional category in `ref`. Directories, search and statistics use an empty string. The public projection strips references to unavailable records.

Article content uses Markdown and a [front matter schema](../../schemas/article.v1.schema.json). The visitor renderer supports the allowed text formatting. Media and genealogical links are managed separately, and approval is managed in the editor. Each saved draft retains its content in the versioned database snapshot. YAML, Markdown and media are available through administrator export. Temporary article and source recovery uses session storage in the active tab and explicit sign-out clears it.

### Article illustrations and links

Use the ordered `placements` list in article metadata. A position of zero precedes the text. A positive `after` counts blank-line-separated text blocks, including headings. Positions beyond the end render last. Items at the same position use list order. Recheck positions after editing the text.

A source entry references a library record. Its optional `detail` opens another source, for example a complete scan behind a crop. Both must be visible. A story entry opens a different article. The server filters references against the current visitor projection. Labels and images come from projected targets, so there is no duplicate caption, HTML, external URL or original file key in the placement. Private editor previews can show pending material. Review the visitor preview before publication.
