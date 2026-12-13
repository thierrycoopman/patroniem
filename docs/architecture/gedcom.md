# The GEDCOM workshop

## Current workshop

The browser workshop opens from administration or from the generated `build/werkplaats.html` file. The standalone file embeds the application and its fonts, hashes the inline script for its content security policy, and processes files in memory. The editor can retain a short undo history and download a result without changing the opened file. Signed-in administrators can also load the original private archive where the operator has enabled it. [Archive setup](hosting.md#load-an-optional-private-research-archive)

The [TypeScript library](../../src/workshop/index.ts) and `npm run gedcom -- --help` expose the same core operations. The codec returns diagnostics with codes and parameters, and the interface and CLI format them in Dutch. GEDCOM 5.5, 5.5.1 and 7.0 inputs can be inspected. ZIP input is limited to one root-level GEDCOM entry, with bounded inflation and checks on entry size and integrity. Export writes 5.5.1 or 7.0 and reports omissions and structures retained as extensions. The CLI asks for `--allow-private` before writing an export with living, unknown or restricted material. When a byte-for-byte copy is needed, use the original file.

The tokenizer can consume chunks. Graph operations use an indexed tree in memory. The browser's private research view and the site's public publication projection have their own permissions. The bridge preserves recorded restrictions when deriving relationships and evidence, including reciprocal family links. Site imports preserve comparison baselines and require decisions on suggested identity matches.

## Planned distribution and design

Publish the core as an installable TypeScript library with a documented API and the workshop as a separately installable CLI. Provide stable machine-readable reports and a durable offline workspace for decisions and source baselines. Recheck shareable exports against an explicit disclosure policy.

The independent compatibility exercise uses packages installed on a clean offline machine. Inspect two fixtures, review a merge, extract a branch and reimport it. Run the same case through the library and web adapter. Compare normalised facts, restrictions, warnings and omissions. Document version compatibility and include an example with every release.

## Target workflow

A streaming codec can explain exactly where a malformed line came from and process a large file with bounded memory. Graph operations need a durable index and more than a stream. A general change planner can represent a complex split, but asking a casual editor to configure every traversal option would overwhelm them. The task wizard supplies tested defaults and an explanation of the result. Retain all three layers, with the codec below the planner and the wizard using its preview. Keep storage and translation out of the codec.

1. **Inspect.** Fingerprint the original bytes. Show version, exporter, encoding, media references, counts, structure anomalies and likely dialect. Distinguish invalid syntax, valid but unsupported structures and uncertain interpretations. Make diagnostics navigable by record, line, byte range and tag path. Preserve the untouched original.
2. **Read and index.** Feed ordered tokens into a loss-aware tree with source spans. Store a separate index of definitions, typed references, incoming edges and media. Resolve forward references after reading. Keep unknown subtrees in context. A recoverable read is useful for inspection even when publication is blocked. [Wire format and scanner](../research/gedcom-formats.md)
3. **Interpret.** Build assertions with source, original spelling, normalised comparison value, date range, quality and restrictions. Track which profile suggested each mapping. Keep a reference from each claim back to the exact source fragments. A new interpretation can be replayed independently of the original bytes.
4. **Plan.** Compare, update, combine, merge, separate, undo or extract against immutable revisions. Review one consequential decision at a time. Show affected households, sources and visibility. Store affirmative and rejected matches, including source lineage. [Operation contracts and acceptance tests](../research/gedcom-operations.md)
5. **Repair or convert.** Offer individual fixes for missing reciprocal links, invalid pointers, missing media and encoding errors. Show proposed changes and side effects. Preserve unresolvable evidence privately. Renumber only verified references. Never perform a bulk identity merge as a repair.
6. **Write and verify.** Choose 5.5.1, 7.0 or GEDZIP. Preview losses by destination program and version. Keep an independent list of preserved, transformed, omitted and blocked fields. Re-read the output, compare semantic graphs, then test with an independent reader. A shared file must pass a separate privacy scan covering text, linked evidence and media bytes.

## Compatibility work and acceptance

Maintain a matrix per reader, writer and exporter version with separate results for parsing, semantic fidelity, extension retention, media and privacy. Include synthetic generators, malformed mutations, upstream examples with verified licences and opt-in private tests. Track orphan evidence and unsupported fields explicitly. A successful parse alone earns no round-trip claim.

- Pin the specification revision, machine-readable definitions and validator version. The 7.0.18 changelog corrects a longitude grammar defect in 7.0.17. Test both longitudes and date ranges. [Changelog](https://gedcom.io/changelog/)
- Evaluate the FamilySearch-listed JavaScript validator and an independent converter offline against generated samples. Check dependencies, licence, memory, extension support and diagnostics before selecting libraries. Keep private files off public validation sites. [Tools](https://gedcom.io/tools/)
- Test the same fixture with every byte boundary around a combining mark, multibyte character, line ending and escaped at sign. Shuffle record order, renumber all pointers, duplicate a submission, interrupt a write and restart it. Verify identity and provenance survive.
- Use synthetic families with aliases written as text, a christening witness, private notes nested under public records, blank family flags, inline citations, remarriages, adoption, conflicting dates and repeated ancestors. Test 50,000 people and families with many children. Measure peak memory, latency, throughput, retries and D1 write costs.
- Distinguish exact original download, same-dialect edited export, cross-version conversion and privacy-filtered sharing. Only the original promises identical bytes. Maintain a complete application backup for revisions, audit history, profile rules and editorial state.

## Reviewing death evidence

Open **Stamboom bekijken → Overlijden beoordelen** in the private workshop. The selection applies to the open GEDCOM only. The thresholds and search stay in the in-memory navigation history for the current research session. There is no change to the original file, imported status, visitor selection, media permissions or exports. The workshop cannot account for restrictions that exist only in a separate database.

A dated death and an explicit undated death marker have separate lists. A dated burial is a research lead. For people without a recorded death, a birth more than 110 years ago suggests a presumed death. When birth is absent, two recorded parental deaths at least 60 years ago give a research lead. If both were more than 110 years ago the suggestion is stronger. Both thresholds can be adjusted. Partial dates use the last possible day for elapsed time. Estimates never propagate to another generation. Only a single matching parent family can support a suggestion. Ambiguous dates, living flags and restrictions cannot provide positive evidence. Verify records individually before any status change.
