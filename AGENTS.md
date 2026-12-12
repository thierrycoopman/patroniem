# Working on Patroniem

Read README.md and docs/roadmap.md first. Use the linked design note for the task. This checkout is the reusable software project. Keep all work inside it unless the maintainer explicitly authorises a private migration task.

- Use English for project docs and identifiers. Write every visitor and admin label, error, email and example interaction in clear Dutch. Put UI strings in the locale catalogue when the application exists.
- Design from Patroniem’s Dutch family journeys and theme brief. Keep product comparisons in research notes. Create original navigation, page compositions, labels and components. Keep installation-specific adapters and mappings in the operator’s private workspace.
- Use fictional data. Keep exports, database dumps, scans, production configuration, logs and identifiable screenshots out of Git, CI, issues and agent prompts. Never search parent directories for test data.
- Keep the GEDCOM codec independent of storage, UI and hosting. Preserve raw evidence, provenance, uncertainty and restrictions. Report conversion losses. Never merge by name or document-local ID alone.
- Exercise every change that affects visibility against living, unknown, withdrawn and linked records. A hidden relationship must stay hidden in search, exports and caches. A configuration value cannot grant access.
- Keep the normal editor task understandable without YAML or GEDCOM vocabulary. Test keyboard, narrow screens and long names when changing UI.
- Update the matching schema, example and design note together. Run `npm test`, `npm run build`, `uv run scripts/check-examples.py` and inspect `git diff --check`. State exactly what was tested and what remains a proposal.
- For parallel work, agree on contracts and file ownership first. Use one branch per task. Human maintainers review data migrations, policy and release decisions.
