# Patroniem

[![Status: Preview](https://img.shields.io/badge/status-preview-976526)](docs/roadmap.md)
[![License: MIT](https://img.shields.io/badge/license-MIT-175440)](LICENSE)
[![CI](https://github.com/thierrycoopman/patroniem/actions/workflows/ci.yml/badge.svg)](https://github.com/thierrycoopman/patroniem/actions/workflows/ci.yml)
[![CodeQL](https://github.com/thierrycoopman/patroniem/actions/workflows/codeql.yml/badge.svg)](https://github.com/thierrycoopman/patroniem/actions/workflows/codeql.yml)
[![Node.js 26 or newer](https://img.shields.io/badge/Node.js-26%2B-376844?logo=nodedotjs&logoColor=white)](package.json)
[![Cloudflare Pages](https://img.shields.io/badge/Cloudflare-Pages-C55415?logo=cloudflare&logoColor=white)](docs/architecture/hosting.md)
[![Human authored](https://img.shields.io/badge/Human-authored-175440)](#contributing-and-license)
[![AI built](https://img.shields.io/badge/AI-built-485C91)](#contributing-and-license)

**Patroniem is open-source software for publishing a family history website.** Bring your family tree, photographs, documents and stories together under your family’s name. Run your own installation and decide what visitors can see.

A visitor can start with a grandparent’s name, follow a branch to another town and open the record behind a date. A family historian can add a scan, connect it to everyone named in the document and preview the result before publishing.

[Try the preview](#try-the-preview) · [Explore the GEDCOM workshop](#gedcom-workshop) · [Plan an installation](docs/architecture/hosting.md) · [Contribute](CONTRIBUTING.md)

## What you can do

| Task                         | How Patroniem helps                                                                                                                                                  |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Explore a family**         | Search by name, place or period. Compare namesakes, trace relationships and switch between family trees, pedigree charts and fan charts.                             |
| **Document your research**   | Connect people and events to sources. Keep multiple scans together, such as the front and back of a memorial card.                                                   |
| **Tell the family’s story**  | Write illustrated articles and build pages with interactive trees, family branches and collections. Choose a theme and arrange the navigation without editing code.  |
| **Review before publishing** | Save drafts, inspect the visitor view and restore earlier revisions. Living people and people whose living status is unknown stay private.                           |
| **Keep a portable copy**     | Export the saved draft, YAML settings, Markdown articles and linked media in a ZIP file. Installations with a private GEDCOM archive also include the original file. |

## Try the preview

Install **Node.js 26 or newer** and npm. From the repository root, run these commands in order.

```sh
npm ci
npm run build
npm start
```

The local Node adapter is for preview. Cloudflare Pages with Access is the supported production deployment. [Hosting runbook](docs/architecture/hosting.md)

Open [the family website](http://127.0.0.1:4173/) or go straight to [an interactive tree](http://127.0.0.1:4173/stamboom/marie). The sample family is fictional and the period illustrations are AI-generated.

The current interface and [administrator guide](http://127.0.0.1:4173/beheer/handleiding) are in Dutch. Open [Beheer](http://127.0.0.1:4173/beheer) and choose **Lokaal beheer openen** to try the editor. **Uitleg bij dit scherm** opens instructions for the task at hand.

> [!IMPORTANT]
> Keep the local preview on this computer and use fictional data. Anyone who can reach the preview can open its administrator account. Read the [hosting guide](docs/architecture/hosting.md) before setting up a family site.

## GEDCOM workshop

Inspect a file, compare exports, review possible duplicates or save a single family branch. The [workshop](http://127.0.0.1:4173/beheer/werkplaats) opens from administration. You can also open `build/werkplaats.html` directly in a browser after building the project. It works offline and processes files in memory.

Save your results before closing the workshop. An archive import reads one GEDCOM file and leaves attachments behind. Review conversion warnings and check the result in the receiving application. Workshop exports can include living people.

For command-line usage, run `npm run gedcom -- --help`. See the [format reference](docs/research/gedcom-formats.md) and [guide to merging and splitting records](docs/research/gedcom-operations.md).

## Manage a family site

| In administration        | What you can change                                                                                                                                                  |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Website**              | Set the family name, theme, pages, menu and branches. A person can belong to several branches. Choosing a starting person does not assign descendants automatically. |
| **Verhalen**             | Write articles or exchange [Markdown files with YAML metadata](examples/site/article.md). Review imported text before approving it.                                  |
| **Foto’s en documenten** | Organise photographs, scans and PDFs into collections. Check captions, rights and details about living people on every page.                                         |
| **Reservekopie**         | Download a private, unencrypted archive of the saved draft. Store it securely and keep independent backups of the database and original files.                       |

Editors prepare drafts and can tighten privacy restrictions. Administrators publish and restore revisions. Approving material updates the draft, and **Meteen offline halen** removes an existing publication and its affected media immediately. [Publication and configuration](docs/architecture/configuration.md#publication-and-withdrawal)

The editor uses the same [configuration model](docs/architecture/configuration.md) as the [example site](examples/site/site.yaml) and [import profile](examples/site/import.yaml). See the [site schema](schemas/site.v1.schema.json) for supported settings.

## Development

Use `nvm use` to select Node 26 if you use nvm. Use `npm run dev` for live editing. The local server stores its database in `.local/preview.sqlite` and uploaded files in `.local/media/`.

| Code                                             | Responsibility                                                                            |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| [Family explorer](src/family)                    | Profiles, relationships, timelines and charts                                             |
| [Administration](src/admin)                      | Editorial tools, import review, publication and the user guide                            |
| [GEDCOM workshop](src/workshop)                  | File parsing, comparison, conversion and the [library entry point](src/workshop/index.ts) |
| [Server](server)                                 | API, visibility rules, local SQLite storage and fictional sample data                     |
| [Cloudflare adapter](functions/api)              | Pages Functions, D1 and R2                                                                |
| [Schemas](schemas) and [examples](examples/site) | Portable configuration and article formats                                                |

From a clean checkout, install dependencies and Chromium, then run the checks. The example validator requires [uv](https://docs.astral.sh/uv/).

```sh
npm ci
npx playwright install chromium
npm run format:check
npm run lint
npm run check
npm test
npm run build
uv run scripts/check-examples.py
npm run test:e2e
node scripts/bench-50k.ts
npm audit --audit-level=high
git diff --check
```

The root build and type checks use TypeScript 7. The private [lint workspace](tooling/lint/package.json) keeps TypeScript 6 for `typescript-eslint` and its `ts-api-utils` dependency, which still use the older compiler API. A single `npm ci` installs both. Remove the workspace and the `ts-api-utils` override together when the linter supports TypeScript 7.

Playwright uses the built site and fictional data. CI installs Chromium with its system dependencies. The release rehearsal repeats the browser suite with `npm run test:e2e -- --repeat-each=2`.

The [roadmap](docs/roadmap.md) distinguishes planned work from the current preview. Design notes cover the [visitor and editor experience](docs/design/experience.md), [themes](docs/design/themes.md), the [design system](docs/design/system.md) and [GEDCOM architecture](docs/architecture/gedcom.md).

## Contributing and license

**Human-authored, AI-implemented.** Human maintainers define the product, review changes and decide what ships. AI agents assist with research, documentation and implementation.

Read the [contribution guide](CONTRIBUTING.md), [code of conduct](CODE_OF_CONDUCT.md) and [instructions for agents](AGENTS.md). Use fictional examples in public discussions and tests. [Report security or privacy concerns privately](SECURITY.md).

Patroniem is released under the [MIT License](LICENSE).
