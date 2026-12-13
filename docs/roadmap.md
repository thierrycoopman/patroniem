# Roadmap for review

Give families a self-hosted website where visitors can explore their history and invited editors can maintain it. Make it easy for older visitors to identify a relative, follow a branch and check the sources. Support repeated imports alongside direct edits. Start with one installation per site. Prepare French, English, German, Spanish and Italian catalogues for future public releases.

## Agreed product decisions

Use MIT for the software. Ship the [GEDCOM workshop](architecture/gedcom.md) as an independent library and offline command-line tool alongside the web application. Make [curated themes](design/themes.md) responsible for the visual design. The [domain tour](research/domain-tour.md) informs product decisions. Design the information architecture around a visitor’s questions and an editor’s evidence.

## Current hardening preview

| Area         | Implemented                                                                                                                                                                                                                                                                               |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Foundation   | Node 26+ and TypeScript tooling, fictional demo data, build-time validators and CI checks. The local adapter stores preview revisions in SQLite. Cloudflare Pages with Access, D1 and R2 is the supported production deployment.                                                          |
| Visitor site | Indexed name and period search, profile comparison, household and timeline views, source records, list and diagram views, pedigree and fan charts, and bounded relationship paths. The two Dutch themes share focus cues, adjustable text size, reduced motion and forced-colour support. |
| Editor       | Draft revision checks, attribution, separate editor and administrator permissions, YAML leaf patching, import review, article and media editing, and portable backup restore.                                                                                                             |
| Publication  | An allowlisted visitor projection from versioned snapshots, explicit withdrawal, and an indexed public media gate. Living, unknown and restricted records remain private.                                                                                                                 |
| Workshop     | Standalone offline HTML, reusable GEDCOM TypeScript entry point, CLI, diagnostics, comparisons, merge and split, extraction and conversion with loss reports.                                                                                                                             |
| Verification | Runnable unit and browser checks with synthetic data, automated accessibility checks, a 50,000-person benchmark and an isolated [hosting rehearsal](architecture/hosting.md).                                                                                                             |

## Proposed repository boundaries

Introduce each directory with working code and a short local guide describing its purpose, public entry points, checks and constraints.

| Path                                  | Responsibility                                                                                     |
| ------------------------------------- | -------------------------------------------------------------------------------------------------- |
| apps/web                              | React Router, Vite, public server rendering and private administration                             |
| apps/cli                              | Offline inspection, migration, conversion and verification                                         |
| packages/gedcom                       | Streaming codec, document model, version profiles and GEDZIP                                       |
| packages/genealogy                    | People, relationships, assertions, places, source evidence and revision-bound operations           |
| packages/publication                  | Visibility policy, public projection, redaction and withdrawal                                     |
| packages/ui                           | Accessible shadcn components, tokens, chart layouts, examples and localisation                     |
| packages/config                       | YAML parsing, schema migration and safe presentation model                                         |
| adapters/cloudflare and adapters/node | Workers, D1, R2 and Queues alongside Node, SQLite, files and persistent jobs                       |
| schemas and examples                  | Versioned contracts and fictional configuration                                                    |
| docs                                  | Research, design, architecture, decisions and eventually installation, recovery and release guides |

## Work planned after the hardening preview

1. **Visitor research.** Test alternative household layouts with older visitors. Let a source open beside the event where there is sufficient width. Test handling of long translated labels, dense pedigrees and repeated ancestors. [Experience specification](design/experience.md)
2. **Evidence and migration.** Add competing sourced assertions and a durable editor review queue. Validate loss reports and semantic round trips against independent readers. Rehearse private migrations in the operator's workspace. [GEDCOM architecture](architecture/gedcom.md)
3. **Publication at larger scale.** Evaluate indexed visitor storage, paginated queries and independent background jobs. Exercise time and storage limits, privacy changes, and recovery under interruption.
4. **Accessibility and languages.** Complement automated checks with keyboard, screen reader and older visitor studies. Evaluate longer translations and a pseudo-locale before adding more catalogues. [Themes](design/themes.md)
5. **Installation rehearsal.** On isolated Cloudflare staging with synthetic data, exercise Access roles, old links, restoration, migration, traffic switch and rollback. Promote the tested build after maintainer review. Each operator owns their site's privacy, rights and release decisions.

Run parallel efforts on codec and data, user experience, and infrastructure and publication, with one integration lead. Require separate review of privacy and migration changes. Keep credentials, hostnames, real data and migration reports in the operator's private workspace.
