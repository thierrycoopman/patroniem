# Working on Patroniem

Read README.md and docs/roadmap.md first. Use the linked design note for the task. This checkout is the reusable software project. Keep all work inside it unless the maintainer explicitly authorises a private migration task.

- Use English for project docs and identifiers. Write interface copy in clear, everyday language. The current locale is Dutch. Keep translatable strings in the locale catalogue.
- Design from Patroniem’s visitor and editor journeys and theme brief. Keep product comparisons in research notes. Create original navigation, page compositions, labels and components. Keep installation-specific adapters and mappings in the operator’s private workspace.
- Use fictional data. Keep exports, database dumps, scans, production configuration, logs and identifiable screenshots out of Git, CI, issues and agent prompts. Never search parent directories for test data.
- Keep the GEDCOM codec independent of storage, UI and hosting. Preserve raw evidence, provenance, uncertainty and restrictions. Report conversion losses. Never merge by name or document-local ID alone.
- Exercise every change that affects visibility against living, unknown, withdrawn and linked records. A hidden relationship must stay hidden in search, exports and caches. A configuration value cannot grant access.
- Keep the normal editor task understandable without YAML or GEDCOM vocabulary. Test keyboard, narrow screens and long names when changing UI.
- Update the matching schema, example and design note together. Run the checks below. State exactly what was tested and what remains a proposal.
- For parallel work, agree on contracts and file ownership first. Use one branch per task. Human maintainers review data migrations, policy and release decisions.

## Verification

Install dependencies and Chromium as described in the [development guide](README.md#development). Run from the repository root with fictional data.

```sh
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

For release changes, repeat the browser suite with `npm run test:e2e -- --repeat-each=2`. Rehearse hosting and data changes on isolated staging with fictional fixtures. [Hosting runbook](docs/architecture/hosting.md)
