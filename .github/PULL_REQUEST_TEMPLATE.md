## Summary

<!-- Describe what changed and why. Reference the driving issue if one exists (e.g. Closes #12 or Refs #12). -->

## Type of change

- [ ] Bug fix
- [ ] Feature or enhancement
- [ ] Documentation
- [ ] Maintenance, CI or dependencies
- [ ] Privacy or security hardening
- [ ] Schema or data contract change

## Privacy, compatibility and UI notes

<!--
- Visibility & privacy: how were living, unknown, withdrawn, and linked records checked?
- Schema changes: describe the migration path and the invalid example that validation rejects.
- UI changes: attach before/after views using fictional data only, and note keyboard / narrow-screen checks.
-->

## Verification

- [ ] `npm run check`
- [ ] `npm test`
- [ ] `npm run build`
- [ ] `uv run scripts/check-examples.py`
- [ ] `npm run test:e2e`
- [ ] `git diff --check`

<!-- State exactly what was verified, any environment limits, and anything that remains a proposal. -->

## AI assistance and external assets

<!-- Disclose any AI assistance used, and document the origin and redistribution terms of any external assets. -->

## Checklist

- [ ] Change is focused on one task on a dedicated feature branch (not `main` or `stable`)
- [ ] Uses fictional data only; staged diff contains no private archives, credentials, logs or installation config
- [ ] Matching schema, example, design note and tests updated together where applicable
