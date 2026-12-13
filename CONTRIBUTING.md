# Contributing to Patroniem

A useful contribution starts with something a family historian, visitor or site owner wants to do. Describe the task, what happened and what you expected.

## Protect family records

Use fictional people, places and records in examples, screenshots and tests. Recreate sensitive examples from scratch. Keep real archives, credentials and installation details out of issues and pull requests. Follow the [private reporting guidance](SECURITY.md) for security or privacy concerns.

## Report a GEDCOM issue

Include the file’s declared GEDCOM version, the software that produced it and the smallest synthetic example that reproduces the problem. Explain which facts or relationships should survive the operation. Link to the relevant specification section if you know it.

## Propose a change

1. Keep the change focused on one task. Explain your approach, the alternatives you considered and any effects on privacy or compatibility.
2. For interface changes, include before and after views with fictional data. For schema changes, include a migration path and an example that validation should reject.
3. Run the [development checks](README.md#development), including formatting, lint, type checking, unit and browser tests, the production build, example validation, the 50,000-person benchmark, dependency audit and whitespace checks. Describe what you verified and any limitations that remain.
4. Rehearse hosting and migration changes against a fictional installation. Use the [hosting runbook](docs/architecture/hosting.md) to check access, withdrawal, restore and rollback.
5. Review the staged diff for private content. Disclose any AI assistance and document the origin and redistribution terms of external assets.

Human maintainers review and accept contributions. Submit original work under the [MIT License](LICENSE). AI agents should also follow the [repository instructions](AGENTS.md).
