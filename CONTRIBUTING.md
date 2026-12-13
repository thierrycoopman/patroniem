# Contributing to Patroniem

A useful contribution starts with something a family historian, visitor or site owner wants to do. Describe the task, what happened and what you expected.

By participating in this repository, you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Protect family records

Use fictional people, places and records in examples, screenshots and tests. Recreate sensitive examples from scratch. Keep real archives, credentials and installation details out of issues and pull requests. Follow the [private reporting guidance](SECURITY.md) for security or privacy concerns.

## Using GitHub Issues

Search [existing issues](https://github.com/thierrycoopman/patroniem/issues) before opening a new one. Choose the matching issue form:

- **Bug report** for broken behavior using fictional data or the built-in sample family.
- **Feature request** for new capabilities or improvements grounded in a visitor, historian or site owner goal.
- **GEDCOM compatibility or conversion issue** for parser, comparison, export or GEDZIP problems with a minimal synthetic snippet.
- **Maintenance, documentation or architecture task** for scoped documentation, CI, accessibility, refactoring or non-sensitive hardening work.

Never open a public issue for a security vulnerability or living-person visibility leak; use [GitHub Private Vulnerability Reporting](https://github.com/thierrycoopman/patroniem/security/advisories/new) instead.

## Report a GEDCOM issue

Include the file’s declared GEDCOM version, the software that produced it and the smallest synthetic example that reproduces the problem. Explain which facts or relationships should survive the operation. Link to the relevant specification section if you know it.

## Branches and Pull Requests

`main` is the protected integration branch and `stable` is the protected release branch.

1. Branch from an up-to-date `main` using one focused branch per task (for example `feat/...`, `fix/...`, `docs/...` or `chore/...`).
2. Keep the change focused on one task. Explain your approach, the alternatives you considered and any effects on privacy or compatibility.
3. Reference the driving issue (`Closes #<number>` or `Refs #<number>`) and complete the [pull request template](.github/PULL_REQUEST_TEMPLATE.md).
4. Ensure all CI checks and required reviews pass before merge.

## Propose a change

1. For interface changes, include before and after views with fictional data. For schema changes, include a migration path and an example that validation should reject.
2. Run the [development checks](README.md#development), including formatting, lint, type checking, unit and browser tests, the production build, example validation, the 50,000-person benchmark, dependency audit and whitespace checks. Describe what you verified and any limitations that remain.
3. Rehearse hosting and migration changes against a fictional installation. Use the [hosting runbook](docs/architecture/hosting.md) to check access, withdrawal, restore and rollback.
4. Review the staged diff for private content. Disclose any AI assistance and document the origin and redistribution terms of external assets.

Human maintainers review and accept contributions. Submit original work under the [MIT License](LICENSE). AI agents should also follow the [repository instructions](AGENTS.md).
