# Patroniem

Dutch-first genealogy software for exploring a family, caring for its records and publishing a privacy-reviewed family history. Each family can run its own installation.

**Human-authored, AI-implemented.** Human maintainers define the product and decide what ships. AI agents assist with research, documentation and implementation. This is a working preview with fictional people and AI-generated period illustrations.

## Run the preview

Use Node.js 24.2+ with npm. From the repository root run each command in order.

```sh
npm ci
npm run build
npm start
```

Open [the family site](http://127.0.0.1:4173/), [a family tree](http://127.0.0.1:4173/stamboom/marie), [administration](http://127.0.0.1:4173/beheer) or [the GEDCOM workshop](http://127.0.0.1:4173/beheer/werkplaats). The local administrator button grants full access to anyone using this computer. Keep this preview on loopback with fictional data. The local database persists in `.local/preview.sqlite`. Use `npm run dev` for live editing.

The built `build/werkplaats.html` runs directly from disk. It contains its own fonts, code and styles, blocks network connections and processes selected files in memory. Download changes before closing the window. Exports are private research copies and may include living people. Archive import reads one GEDCOM file and leaves attachments behind. Version conversion reports uncertain structures and requires review in the receiving program.

```sh
npm run gedcom -- --help
npm run check
npm test
```

## Where things live

| Directory | Purpose |
|---|---|
| src/family | Profiles, relationships, timelines, trees, pedigree and fan charts |
| src/admin | Editing, privacy, import review, history, YAML and publication |
| src/workshop | File codec, operations, conversion, UI and tests. Import the library from index.ts |
| server | Shared API and public projection, fictional seed and local SQLite adapter |
| functions/api | Cloudflare Pages runtime adapter. [Installation notes](docs/architecture/hosting.md) |
| schemas, examples | Portable site and import configuration |

## Start here

- **Family historians** can follow the [Dutch visitor and editor journeys](docs/design/experience.md) and review how [merges, corrections and branch exports](docs/research/gedcom-operations.md) work.
- **Site owners** can explore the [configuration model](docs/architecture/configuration.md), [fictional website](examples/site/site.yaml) and [private import profile](examples/site/import.yaml).
- **Product reviewers** can read the [genealogy product tour](docs/research/domain-tour.md) and [Patroniem theme brief](docs/design/themes.md).
- **Developers** can start with the [roadmap](docs/roadmap.md), [GEDCOM architecture](docs/architecture/gedcom.md) and [format reference](docs/research/gedcom-formats.md).
- **Contributors and agents** should read [Contributing](CONTRIBUTING.md), [agent instructions](AGENTS.md) and [security reporting](SECURITY.md).

## Check the examples

With [uv](https://docs.astral.sh/uv/) installed, run the following from the repository root.

```sh
uv run scripts/check-examples.py
```

The check validates both schemas and example files, cross-references within the site configuration and selected negative cases. The application will check permissions and published content at runtime.

## Project status

Patroniem is licensed under the [MIT License](LICENSE). Use fictional data in discussions, examples and tests. Real family records and deployment details belong in separate private storage.

### Family identity and branches

Use **Beheer → Website** to set the short family name, introductory text, menu and family branches. The [example configuration](examples/site/site.yaml) shows the matching YAML. Use stable branch IDs and assign one or more memberships on each person’s record. A starting person is optional and appears only if visible. A branch describes recorded membership and does not infer a shared ancestor. Keep names of living people and private references out of public editorial text.

Use `branches`, `statistics` and `search` as menu entries. Pages can include an introduction, stories and collections. The website settings editor validates the YAML against the [site schema](schemas/site.v1.schema.json). Store family content and installation settings outside this repository.

## Editing family content

Open the Dutch [administrator guide](http://127.0.0.1:4173/beheer/handleiding) after starting the local preview. Search by task or print one chapter or the full guide. The **Uitleg bij dit scherm** button opens a separate help tab.

- Use **Website** to assemble pages and homepage sections, select people and sources, reorder sections, preview and save. Keep free text free of private names.
- Use **Verhalen** to edit formatted articles. [Markdown with YAML metadata](examples/site/article.md) can be imported and exported per article. Approval is always a separate editorial action.
- Use **Mediabibliotheek** to catalogue photographs, multi-sided scans and PDFs. See [hosting](docs/architecture/hosting.md) for private object storage.
- Use **Reservekopie** on a trusted device. The unencrypted ZIP includes the saved draft, linked assets, configuration, articles, and optional original GEDCOM. Treat every export as private.
