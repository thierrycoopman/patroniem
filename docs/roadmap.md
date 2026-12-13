# Roadmap for review

Give families a self-hosted website where visitors can explore their history and invited editors can maintain it. Make it easy for older visitors to identify a relative, follow a branch and check the sources. Support repeated imports alongside direct edits. Start with one installation per site. Prepare French, English, German, Spanish and Italian catalogues for future public releases.

## Agreed product decisions

Use MIT for the software. Ship the [GEDCOM workshop](architecture/gedcom.md) as an independent library and offline command-line tool alongside the web application. Make [curated themes](design/themes.md) responsible for the visual design. The [domain tour](research/domain-tour.md) informs product decisions. Design the information architecture around a visitor’s questions and an editor’s evidence.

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

## Delivery and review

1. **Foundation.** Pin the TypeScript toolchain, generate a fictional family, create isolated local and staging environments and establish CI. Build a gallery of interface controls and failure states. Agree on identity, revision and privacy contracts.
2. **First usable journey.** Find two namesakes, inspect a household, follow a maternal line and read a source. Correct a place, import a competing value and resolve it. Preview as a visitor with a concealed living child. Try both themes on the same household. Open one marriage record from two different relatives and restore the selected person on return. Test alternative household and chart layouts with older visitors. [Experience specification](design/experience.md)
3. **Data integrity.** Deliver the [workshop](architecture/gedcom.md), editing history, profile validation and private migration tooling. Run the CLI and library independently on a clean offline machine. Prove idempotent imports, reversibility, evidence retention and bounded memory. Run private rehearsals outside this repository.
4. **Safe publication.** Invited editors prepare drafts. Administrators approve releases, exports and access. Exclude living, uncertain and restricted records by default. Allowlist facts and edges in a separate public store. Review media and free text independently. Test withdrawal across old revisions, search, relationship paths, previews and caches.
5. **Discovery and site editor.** Add relationship paths, accessible charts, places, stories, collections and the [site editor](architecture/configuration.md). Check translation coverage and test layouts with a pseudo-locale. Use WCAG 2.2 AA and observed task completion as release checks.
6. **Rehearsal and release.** Verify a fresh Node installation and isolated Cloudflare staging with synthetic data. Benchmark with 50,000+ fictional people. Rehearse restore, migration, old links, traffic switch and rollback. Promote the tested build after maintainer review. Each operator owns its own privacy, rights and release decisions.

Run parallel efforts on codec and data, user experience, and infrastructure and publication, with one integration lead. Require separate review of privacy and migration changes. Keep credentials, hostnames, real data and migration reports in the operator's private workspace.
