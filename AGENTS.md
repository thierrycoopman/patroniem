# Working on Patroniem

## Before you start

Read [README.md](README.md), [docs/roadmap.md](docs/roadmap.md), and [CONTRIBUTING.md](CONTRIBUTING.md) first, and read the linked design note for the task. This checkout is the reusable open-source software project (`thierrycoopman/patroniem`). Keep all work inside this repository unless a human maintainer explicitly authorises a private migration task outside it.

## Product, privacy and domain rules

- **Language and copy**: Use English for project documentation, issues, pull requests, and code identifiers. Write interface copy in clear, everyday language. The current UI locale is Dutch; keep translatable strings in the locale catalogue (`src/locales/nl/`).
- **Original product design**: Design from Patroniem’s visitor and editor journeys and theme brief. Keep product comparisons in `docs/research/`. Create original navigation, page compositions, labels, and components. Keep installation-specific adapters and mappings in the operator’s private workspace.
- **Fictional data only**: Never use real people or private family records. Keep GEDCOM exports, database dumps, scans, production configuration, logs, credentials, and identifiable screenshots out of Git, CI, GitHub issues, pull requests, and agent prompts. Never search parent directories for test data.
- **GEDCOM integrity**: Keep the GEDCOM codec (`src/workshop/`) independent of storage, UI, and hosting. Preserve raw evidence, provenance, uncertainty, and restrictions. Report conversion losses. Never merge records by name or document-local ID alone.
- **Strict privacy enforcement**: Exercise every change that affects visibility against living, unknown, withdrawn, and linked records. A hidden relationship must stay hidden in search, exports, previews, and caches. A configuration value cannot grant access.
- **Accessible everyday UX**: Keep normal editor tasks understandable without YAML or GEDCOM vocabulary. Test keyboard navigation, narrow screens, and long names when changing UI.
- **Aligned contracts**: Update matching schemas (`schemas/`), fictional examples (`examples/`), tests, and design notes together.
- **Parallel work**: Agree on contracts and file ownership first. Use one branch per task. Human maintainers review data migrations, privacy policy, and release decisions.

## Git, branching and pull request workflow

`main` is the protected integration branch and `stable` is the protected release branch.

1. **Never commit or push directly to `main` or `stable`.**
2. **Always branch from up-to-date `main`**, using one focused branch per task:
   - `feat/<short-slug>` for new capabilities
   - `fix/<short-slug>` for bug fixes
   - `docs/<short-slug>` for documentation
   - `chore/<short-slug>` for maintenance, dependencies, or CI
   - `security/<short-slug>` for non-sensitive hardening (never disclose live vulnerabilities in public branches)
3. **Protect Git hygiene**: Never run `git add -f` on ignored, private, archive, database, or environment files. Never force-push shared branches or bypass required checks.
4. **Open Pull Requests against `main`**:
   - Use `--draft` while work is still in progress.
   - Follow [.github/PULL_REQUEST_TEMPLATE.md](.github/PULL_REQUEST_TEMPLATE.md), link the driving issue (`Closes #<n>` or `Refs #<n>`), disclose AI assistance, document any external asset origins/licenses, and state exactly which checks ran and what remains unverified or proposed.
5. **Human merge and release control**: Do not merge pull requests unless a human maintainer explicitly instructs you to. Only human maintainers promote `main` to `stable` and publish release tags (`v*`).

## Reporting bugs, feature requests and tasks with GitHub Issues

Agents should proactively track scoped bugs, feature requests, GEDCOM edge cases, and follow-up tasks as GitHub issues rather than piling unrelated work into an active PR.

1. **Search first** to avoid duplicates:
   ```sh
   gh issue list -R thierrycoopman/patroniem --state all --search "<keywords>"
   ```
2. **Security and privacy stop rule**: Never file a public issue or open a public PR for a security vulnerability, authentication/access-control bypass, or living-person/private-data exposure. Stop immediately and notify the human maintainer privately so they can use [GitHub Private Vulnerability Reporting](https://github.com/thierrycoopman/patroniem/security/advisories/new) (see [SECURITY.md](SECURITY.md)).
3. **Fictional data only**: Never paste real archives, real names, credentials, production hostnames, private logs, or identifiable screenshots into an issue. Recreate minimal synthetic examples from scratch.
4. **Proactive scoping**: If you uncover an unrelated bug, missing check, or follow-up improvement during a task, keep your current branch focused and open (or propose, if offline) a separate issue referencing the context.
5. **Match repository issue templates and labels**:
   Inspect available labels with `gh label list -R thierrycoopman/patroniem`, always apply `triage` to new issues, and apply `needs-human-decision` (plus `blocked` when work cannot continue) for product, privacy policy, schema migration, or release decisions:

   | Kind                         | Title prefix           | Template                                     | Required labels                                                                        |
   | ---------------------------- | ---------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------- |
   | Bug report                   | `[Bug]: <summary>`     | `.github/ISSUE_TEMPLATE/bug_report.yml`      | `bug`, `triage`, `<area:*>` (+ `privacy` / `accessibility` if applicable)              |
   | Feature request              | `[Feature]: <summary>` | `.github/ISSUE_TEMPLATE/feature_request.yml` | `enhancement`, `triage`, `<area:*>`                                                    |
   | GEDCOM issue                 | `[GEDCOM]: <summary>`  | `.github/ISSUE_TEMPLATE/gedcom_issue.yml`    | `bug`, `area: gedcom`, `triage`                                                        |
   | Engineering / Docs / CI task | `[Task]: <summary>`    | `.github/ISSUE_TEMPLATE/task.yml`            | `triage`, `<documentation\|maintenance\|accessibility\|security\|privacy>`, `<area:*>` |

   Area labels: `area: family-explorer`, `area: admin-cms`, `area: gedcom`, `area: hosting`, `area: schemas`, `area: ci`, `area: i18n`.

6. **Create issues cleanly with `--body-file`** so markdown formatting and snippets stay intact:
   ```sh
   gh issue create -R thierrycoopman/patroniem \
     --title "[Bug]: Short summary of the issue" \
     --label "bug,triage,area: family-explorer" \
     --body-file - <<'EOF'
   ### Area
   Family explorer

   ### Summary and affected task
   Describe which visitor, historian, or editor task fails using everyday language.

   ### Steps to reproduce (fictional data only)
   1. Run `npm run build && npm start`
   2. Open `http://127.0.0.1:4173/...`
   3. Observe the failure with the sample family.

   ### Expected vs actual behavior
   Expected ...; observed ...

   ### Privacy and safety checks
   - [x] Fictional data only
   - [x] Not a security vulnerability or private-data leak
   EOF
   ```

## Verification before pushing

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

Inspect `git status` and `git diff --cached` before committing to confirm no private files, credentials, or unintended `.local/` artifacts are included. In your summary and PR description, state **exactly** what was executed and passed, what was skipped (and why), and what remains a proposal.

## Security and CI hygiene

- **Pin GitHub Actions by commit SHA**: Every `uses:` in `.github/workflows/` must pin a full 40-character commit SHA followed by `# vX.Y.Z`.
- **Least-privilege workflows**: Declare top-level `permissions: {}` and grant only the minimum per-job permissions needed. Set `persist-credentials: false` on `actions/checkout`. Never add deploy tokens or per-installation Cloudflare configuration to Git.
- **Do not skip required CI checks**: Never add `paths:` filters to workflows whose jobs are required status checks.
- **Test privacy invariants**: Whenever changing visibility, server, adapter, schema, or graph code, add or update automated tests covering living, unknown, withdrawn, and linked records.
