# A website described in YAML

**Decision for v1.** Keep two independently versioned documents. Editors can maintain both through forms. An operator can import and export the same documents as files. The hosted installation keeps a revision history of the YAML in private storage and renders a validated snapshot. This works on a Worker without filesystem writes or a GitHub token.

| Owner task                                       | Document and behaviour                                                                                                                                     |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Change name, language or colours                 | [Site YAML](../../examples/site/site.yaml) uses named themes with tested contrast and type scales.                                                         |
| Rearrange links, change the homepage, add a page | Navigation targets built-in routes or page IDs. Pages order approved story and collection references. Content stays in the database.                       |
| Change family charts                             | Opening depth, mobile default and portrait preference. Server caps and individual accessibility controls still apply.                                      |
| Present collections                              | Stable collection IDs, titles and layouts control presentation. Membership, rights, files and captions stay in storage.                                    |
| Describe an exporter's conventions               | [Import YAML](../../examples/site/import.yaml) proposes interpretations and matching hints. It stays private. Each import pins the exact profile revision. |

## Composing a Patroniem site

Start with the questions visitors bring to a family archive. Put name search first, then offer a route through places, a story or a curated collection. A site owner chooses a [theme](../design/themes.md), arranges approved material and previews the result on a phone and a wide screen. The person, household and source views keep the same navigation and accessibility controls across themes.

An operator can prepare existing material in a private migration workspace. Only reviewed content and validated configuration enter the site. Keep source-specific paths, identifiers and transformation rules in that workspace.

## One editing path

1. **Beheer → Website → Stamboom.** “Aantal zichtbare generaties” offers one to four. Changing three to two patches only `charts.initialGenerations`. Keep a syntax tree to preserve comments and ordering. Provide keyboard-operable block reordering. The expert YAML view edits the same draft.
2. **Controleren.** Accept a single bounded UTF-8 YAML 1.2 document with JSON-compatible values. Reject duplicate keys, aliases, merges, explicit tags, non-string keys, non-finite numbers and excessive depth before constructing application objects. Validate with the pinned [site](../../schemas/site.v1.schema.json) or [import](../../schemas/import.v1.schema.json) schema. Resolve references locally. Reject future schema versions until supported. [YAML 1.2.2](https://yaml.org/spec/1.2.2/) · [JSON Schema 2020-12](https://json-schema.org/draft/2020-12)
3. **Application checks.** Ensure unique IDs, valid navigation, compatible rule paths and payloads, consistent encoding and no overlapping rules. Validate story IDs against approved content. Render text as text. No raw scripts, SQL, external includes or arbitrary CSS. A rule can suggest a marriage but cannot remove a restriction, approve an identity or publish. Example error: “De verzameling ‘akten’ bestaat niet meer. Kies een andere verzameling.” Link the field and source location.
4. **Voorbeeld bekijken.** Render the candidate on desktop and phone using the same public projection as the visitor route. Show changed blocks and any blocked references privately. Recheck permissions and current content restrictions on every render. Hide a withdrawn reference immediately, including its heading.
5. **Publiceren.** Administrators activate an immutable validated revision by comparing the draft's base revision against the current one. On conflict, show both edits. An invalid document leaves the last working revision active. Record who changed what and when. A rollback creates a new revision and applies today's privacy rules. Import profiles have a separate approval action and never reach the browser's public payload.

Treat uploaded files as candidate edits through this same flow. Avoid two writable masters. A future Git-managed mode can use read-only administration with downloadable patches. Migrate versions on a copy, show a diff and require approval. The included schema check demonstrates structure and internal links. Runtime policy, safe parsing, comment preservation and the editor remain implementation tasks.

## Version 1 validation

The site, import and article schemas compile at build time to JavaScript functions. The editor runs checks without runtime code generation. The shared validator rejects reserved object keys, circular page and ancestry links, and dangling references. The example checker runs the same schema and site-reference checks against fictional records.

Article dates are empty or real Gregorian calendar dates in `YYYY-MM-DD` form. Import rules for names and occupations apply to person fields. GEDCOM 7 profiles accept UTF-8 or automatic detection.

## Branch directory

The short masthead uses `brand` with `title` as fallback. The optional `introduction` field on a site or page is plain text. The ordered `branches` list supplies stable IDs, titles, places and optional descriptions and starting person IDs. The first three cards appear on the home page. Each visible person's `branches` array supplies memberships. Branches may overlap. The publication projection removes unavailable starting IDs and filters memberships to configured branches. Free text must be reviewed separately. Use the menu keys `branches`, `statistics` and `search` for direct access.

## Editorial documents

The site schema defines ordered page blocks and optional homepage highlights. The editor uses `src/blocks.ts` for block labels. References are local, stable identifiers. Person blocks include profiles, families, trees, timelines and relationships. A text or quote block stores literal text in `ref`. The latest-articles block uses an optional category in `ref`. Directories, search and statistics use an empty string. The public projection strips references to unavailable records. Review free text separately.

Article content uses Markdown and a [front matter schema](../../schemas/article.v1.schema.json). React renders the supported formatting with raw HTML, embedded remote images and inline links disabled. Media and genealogical links are managed separately. The front matter cannot set approval. Each saved draft retains its content in the versioned database snapshot. YAML, Markdown and media are available through export without granting Git access to editors. Temporary article and source recovery uses session storage in the active tab and explicit sign-out clears it.
