# The GEDCOM workshop

Design the workshop as reusable TypeScript packages with a localisable interface. A historian can inspect a file without first creating a site. The same operations should work through an offline command line, an automated test and the administration screens.

## Independent distribution

Publish the core as an installable TypeScript library with a documented API and the workshop as a separately installable CLI. Provide localised help and stable machine-readable reports. Support inspection, validation, comparison, merge planning, splitting and conversion without a website, account or network. A local workspace stores decisions and source baselines. Offline commands write new outputs and keep inputs intact. Recheck shareable exports against an explicit disclosure policy. Without a trusted approval record, withhold unreviewed content.

Release gate: on a clean machine with the packages installed and networking disabled, inspect two fixtures, review a merge, extract a branch and reimport it. Run the same case through the library and web adapter. Compare normalised facts, restrictions, warnings and omissions. Document version compatibility and include an example with every release.

## Three interfaces for three jobs

A streaming codec can explain exactly where a malformed line came from and process a large file with bounded memory. Graph operations need a durable index and more than a stream. A general change planner can represent a complex split, but asking a casual editor to configure every traversal option would overwhelm them. The task wizard supplies tested defaults and an explanation of the result. Retain all three layers, with the codec below the planner and the wizard using its preview. Keep storage and translation out of the codec.

1. **Inspect.** Fingerprint the original bytes. Show version, exporter, encoding, media references, counts, structure anomalies and likely dialect. Distinguish invalid syntax, valid but unsupported structures and uncertain interpretations. Make diagnostics navigable by record, line, byte range and tag path. Preserve the untouched original.
2. **Read and index.** Feed ordered tokens into a loss-aware tree with source spans. Store a separate index of definitions, typed references, incoming edges and media. Resolve forward references after reading. Keep unknown subtrees in context. A recoverable read is useful for inspection even when publication is blocked. [Wire format and scanner](../research/gedcom-formats.md)
3. **Interpret.** Build assertions with source, original spelling, normalised comparison value, date range, quality and restrictions. Track which profile suggested each mapping. Keep a reference from each claim back to the exact source fragments. A new interpretation can be replayed independently of the original bytes.
4. **Plan.** Compare, update, combine, merge, separate, undo or extract against immutable revisions. Review one consequential decision at a time. Show affected households, sources and visibility. Store affirmative and rejected matches, including source lineage. [Operation contracts and acceptance tests](../research/gedcom-operations.md)
5. **Repair or convert.** Offer individual fixes for missing reciprocal links, invalid pointers, missing media and encoding errors. Show proposed changes and side effects. Preserve unresolvable evidence privately. Renumber only verified references. Never perform a bulk identity merge as a repair.
6. **Write and verify.** Choose 5.5.1, 7.0 or GEDZIP. Preview losses by destination program and version. Keep an independent list of preserved, transformed, omitted and blocked fields. Re-read the output, compare semantic graphs, then test with an independent reader. A shared file must pass a separate privacy scan covering text, linked evidence and media bytes.

## Compatibility programme

Maintain a matrix per reader, writer and exporter version with separate results for parsing, semantic fidelity, extension retention, media and privacy. Include synthetic generators, malformed mutations, upstream examples with verified licences and opt-in private tests. Track orphan evidence and unsupported fields explicitly. A successful parse alone earns no round-trip claim.

- Pin the specification revision, machine-readable definitions and validator version. The 7.0.18 changelog corrects a longitude grammar defect in 7.0.17. Test both longitudes and date ranges. [Changelog](https://gedcom.io/changelog/)
- Evaluate the FamilySearch-listed JavaScript validator and an independent converter offline against generated samples. Check dependencies, licence, memory, extension support and diagnostics before selecting libraries. Keep private files off public validation sites. [Tools](https://gedcom.io/tools/)
- Test the same fixture with every byte boundary around a combining mark, multibyte character, line ending and escaped at sign. Shuffle record order, renumber all pointers, duplicate a submission, interrupt a write and restart it. Verify identity and provenance survive.
- Use synthetic families with aliases written as text, a christening witness, private notes nested under public records, blank family flags, inline citations, remarriages, adoption, conflicting dates and repeated ancestors. Test 50,000 people and families with many children. Measure peak memory, latency, throughput, retries and D1 write costs.
- Distinguish exact original download, same-dialect edited export, cross-version conversion and privacy-filtered sharing. Only the original promises identical bytes. Maintain a complete application backup for revisions, audit history, profile rules and editorial state.
