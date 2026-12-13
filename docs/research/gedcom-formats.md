# GEDCOM interchange for Patroniem

**Recommendation.** Start with a streaming reader for lineage-linked 5.5, 5.5.1 and FamilySearch GEDCOM 7.0. Write 7.0 first, add 5.5.1 for compatibility, and offer unchanged source replay independently of export. Keep GEDZIP packaging separate. Make conversion an explicit operation with a report of every unsupported or ambiguous mapping.

This is a design proposal. The linked specifications define the formats. The proposed defaults, limits and acceptance tests below are Patroniem decisions.

## Select the dialect before interpreting values

Read the version under `HEAD → GEDC → VERS`. A generating application can have its own `SOUR → VERS`. Preserve the declaration verbatim. Compare numeric components, since a string or decimal comparison misorders versions. Use the [FamilySearch specification index](https://gedcom.io/specs/) to scope support. Earlier 5.x releases and the 5.6 XML document are separate inputs outside this initial scope.

| Profile | What changes the reader or writer                                                                                                                                                                         | Primary reference                                                                                                                                                                                                                                   |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5.5     | The character set choices are ANSEL, ASCII and UNICODE. Multimedia records can contain embedded BLOB data. Preserve it even if no media decoder is installed.                                             | [5.5, chapters 1–2, CHARACTER_SET and MULTIMEDIA_RECORD](https://gedcom.io/specifications/ged55.pdf)                                                                                                                                                |
| 5.5.1   | Adds UTF-8 and removes the BLOB representation in favor of file references. Check the required header fields including SOUR, SUBM, GEDC with VERS and FORM, and CHAR. Resolve SUBM to a submitter record. | [5.5.1, changes and chapter 2](https://gedcom.io/specifications/ged551.pdf) and [edition with inline errata](https://gedcom.io/specifications/ged551-with-inline-errata.html)                                                                       |
| 7.0     | UTF-8 only. A leading BOM is recommended and optional. A minimal file needs HEAD, its GEDC and VERS, and TRLR. Omit legacy CHAR and GEDC.FORM.                                                            | [Characters](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#characters), [document grammar](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#document), [minimal example](https://gedcom.io/testfiles/gedcom70/minimal70.ged) |

The [7.0.18 specification](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#a-guide-to-version-numbers) treats patches as clarifications. Emit `7.0` for this profile. For a newer 7.x minor release, retain unfamiliar values, calendars and structures like extensions and mark validation incomplete. Stop semantic import on an unknown major version. The [release history](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#purpose-for-version-7.x) explains why the 1999 draft and 2019 release both appear as 5.5.1 and why changing VERS alone cannot upgrade a file.

**Bootstrap policy.** Buffer a bounded header prefix. Use the BOM and byte layout to identify candidate character widths and byte order, then inspect the version and CHAR before decoding the prefix again. Keep UTF-8 decoder state across chunks. For legacy UNICODE, require a known byte order or an explicit override. ANSEL needs its own mapping and pending combining marks, which can precede their base letter. Test this independently of UTF-8. On a conflict, missing declaration where required, or unsupported codec, report the byte position and require an explicit recovery choice. Never silently substitute replacement characters. See [5.5.1, chapter 3 and Appendix C](https://gedcom.io/specifications/ged551.pdf) and [7 §1.1](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#characters).

## What the scanner must retain

- **Structure and whitespace.** Read a level, optional definition identifier, tag and optional value. Keep the remaining spaces in the value. In 7, a delimiter is one ASCII space. Leading indentation and blank lines are invalid. A child increases the level by one, and returning to an ancestor can close several levels at once. Check for an initial HEAD and final TRLR. Keep malformed lines in recovery mode without guessing a parent. [7 §§1.3–1.4](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#lines) and [5.5.1, chapter 1](https://gedcom.io/specifications/ged551.pdf).
- **Physical lines.** Both [5.5](https://gedcom.io/specifications/ged55.pdf) and [5.5.1](https://gedcom.io/specifications/ged551.pdf) chapter 1 limit a line to 255 characters including syntax and terminator. They allow CR, LF, CRLF and LFCR. [7 §1.3](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#lines) allows CR, LF or CRLF and drops the legacy length ceiling. Carry a pending terminator across chunks. Distinguish application resource limits from format errors.
- **Continuation.** In legacy contexts permitting them, CONC appends directly and CONT starts a new logical line. Avoid splitting at whitespace when generating CONC and budget for the prefix and terminator. In 7 only CONT remains. Preserve empty CONT lines and leading spaces. Keep physical fragments available even when presenting one logical string. [5.5.1, Appendix A, CONC and CONT](https://gedcom.io/specifications/ged551.pdf) and [7 lines](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#lines).
- **At signs.** Classify pointers and legacy escapes before unescaping text. Legacy literal at signs are doubled, with special syntax such as `@#DJULIAN@` for calendars. In 7 only a leading literal at sign on each text fragment is doubled. Interior `@@` stays two characters. Thus `1 NOTE @@I1@` carries text even though the decoded value resembles a pointer. [5.5.1, chapter 1 and DATE_CALENDAR_ESCAPE](https://gedcom.io/specifications/ged551.pdf), [7 grammar](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#lines) and [escape examples](https://gedcom.io/testfiles/gedcom70/escapes.ged).
- **References.** In 7 an unreferenced record may lack an identifier. Identifiers are document-local and unique. `@VOID@` is a reserved null pointer, never a definition or an unresolved person. Index definitions and defer forward references until end of input. Report duplicate, missing and wrong-type targets separately. Use separate internal entity IDs. [7 structures and lines](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#structures) and [void pointer examples](https://gedcom.io/testfiles/gedcom70/voidptr.ged).
- **Context and order.** Store ordered children, including repetitions, instead of a map keyed by tag. Interpret a tag in its parent context. Preserve underscore tags, their descendants and the 7 header’s SCHMA/TAG URI bindings, including declarations the application cannot interpret. Keep the source namespace when merging files. [7 structures](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#structures), [extensions](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#extensions) and [FamilySearch registries](https://github.com/FamilySearch/GEDCOM-registries).

## GEDZIP as a package adapter

[Chapter 4](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#gedzip) defines GEDZIP from 7.0 onward. Its version follows the enclosed dataset. A `.gdz` ZIP contains a root `gedcom.ged` and an entry for each local FilePath. Rename a colliding media file before packing and update its references. Entry names use case-sensitive UTF-8 and slash separators. For example, `media/A%20B.jpg` in the dataset points to `media/A B.jpg` in the archive. A literal percent sign encoded as `%25` must survive one decoding pass.

[FilePath §2.12](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#file-path) distinguishes web URLs, file URLs and relative local paths. Local file URLs are forbidden in GEDZIP. For relative local paths reject a leading slash, parent segments, backslashes, banned characters, queries and fragments. Check encoded forms before allowing access. For standalone GEDCOM the base is the dataset directory. Resolve external references only on explicit request.

**Proposed adapter.** Accept a seekable archive or spool a non-seekable input under a byte quota. Index names first, stream the root through the ordinary codec and open attachments lazily by exact name. Avoid filesystem extraction. Reject ambiguous duplicate names, unsafe paths and links. Bound entry count, actual decompressed bytes per entry and total bytes. Verify integrity while reading. Report missing media individually. Return an explicit unsupported-encryption diagnostic if necessary, since [chapter 4](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#gedzip) permits encryption. Archive indexing and temporary storage are separate costs from parsing text.

## Proposed minimal streaming interface

Use physical lines as the interchange boundary. The following language-neutral signatures use pull streams so the consumer controls backpressure.

```text
Profile = { version, charset, byteOrder?, bomBytes }
Span    = { line, byteStart, byteEndExclusive }
Line    = { level, xref?, tag, wireValue? }
Event   = Begin(Profile)
        | Parsed(Span, Line, rawBytes?)
        | Opaque(Span, rawBytes)
        | Issue(severity, code, Span, message)
        | End(summary)

decode(chunks: Stream<Bytes>, options: { mode, limits, keepRaw, override? })
    -> Stream<Event>
encode(lines: Stream<Line>, profile: Profile, eol, limits)
    -> Stream<Bytes>
```

A Line carries the exact encoded spelling of its value as decoded characters, including escapes. The optional xref includes both delimiters. Raw bytes include the terminator and exclude the initial BOM. Spans use one-based line numbers and zero-based absolute byte offsets. Begin follows successful header detection. A fatal error can terminate before Begin. In strict mode errors abort. Recovery emits a diagnostic and an opaque line when tokenization fails. End indicates a completed scan and reports any errors. Resource and I/O failures always abort. Stage writes until successful completion.

```text
0 HEAD
1 GEDC
2 VERS 7.0
0 @I1@ INDI
1 NOTE @@home
2 CONT contact@example.org
0 TRLR
```

For line five the scanner yields `Line(1, absent, "NOTE", "@@home")`. A logical reader consumes the CONT and returns `"@home\ncontact@example.org"`. An editor replacing the first fragment with `@work` supplies `"@@work"` to the wire writer. Keep escaping in one profile-aware helper. The encoder validates physical syntax and emits the supplied lines, including header and trailer. A semantic writer above it chooses continuation boundaries and creates records.

**Trade-offs.** The scanner needs space for the bounded header, longest accepted line and nesting stack. It can discard each line once consumed. A record iterator is convenient for editing but buffers the largest record. A single logical note may also be arbitrarily large. Offer fragment iteration. Graph validation needs an additional index of definitions and pending pointers, optionally disk-backed. A conversion that creates new records or assigns identifiers may require a second pass. Keep these costs out of the scanner. Use [FamilySearch’s extracted grammar and tables](https://github.com/FamilySearch/GEDCOM/tree/main/extracted-files) as version-pinned aids for a separate validator.

## Round-trip contract and conversion

| Operation               | Proposed acceptance test                                                                                                                                                                                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unchanged source replay | Retain the original stream or concatenate BOM and raw spans in order. Compare SHA-256 with the input, including mixed endings, undecodable bytes and absent final newline. Replay of a package requires the original archive.                                                     |
| Same-profile edit       | With source retention, splice only changed spans when encoding and structure permit. Reparse and compare ordered structures, payload kinds, logical text, identifiers, pointer targets, extensions and all untouched raw spans. Reject unrepresentable characters.                |
| Normalized export       | Permit declared changes to BOM, line endings and legal wrapping. Compare the parsed document after folding continuations. Preserve repeated children, date precision, unknown values and shared references. A second normalized export should be byte-stable with fixed metadata. |
| Repacked GEDZIP         | Compare the dataset semantically and compare exact member names and hashes of uncompressed media. Report unreferenced members before omission. Compression and ZIP metadata may change.                                                                                           |
| Different profile       | Require a report keyed by source span and destination path. Classify mappings as exact, transformed, ambiguous or omitted. Block unresolved loss by default. Validate the output against the destination grammar.                                                                 |

Concrete conversion cases from FamilySearch’s migration guidance follow.

- Convert a shared 5.5.1 NOTE record and its pointers to SNOTE in 7. Keep inline NOTE distinct. Promote embedded multimedia descriptions into OBJE records with pointers. Track generated identifiers to preserve sharing. [NOTE_RECORD](https://gedcom.io/migrate/#note_record) and [non-pointer OBJE](https://gedcom.io/migrate/#non-pointer-obje-substructures).
- Preserve the original spelling of a dual year in PHRASE when supplying an interpreted date. Keep uncertain ranges such as `BET … AND …` distinct from periods such as `FROM … TO …`. Avoid manufacturing a day or month. [Dual dates](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#dual-dates) and [date grammar](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#date).
- A downgrade needs a legacy header and submitter information. Request missing metadata instead of inventing an author. Report unsupported 7 concepts such as explicit negative assertions and void pointers. An omitted event cannot communicate a denial. [5.5.1 header](https://gedcom.io/specifications/ged551.pdf), [7 event semantics](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#events) and [pointer grammar](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html#lines).

## Fixture plan

Use the [FamilySearch test catalog](https://gedcom.io/tools/#example-familysearch-gedcom-70-files) as a starting corpus. Pin source URLs, retrieval revision or date, hashes and expected diagnostics in a manifest. Check redistribution terms before vendoring. The following are proposed assertions, not a claim that a Patroniem implementation has passed them.

| Public inputs                                                                                                                                                                                                                                                        | Assertions                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [minimal70.ged](https://gedcom.io/testfiles/gedcom70/minimal70.ged), [maximal70.ged](https://gedcom.io/testfiles/gedcom70/maximal70.ged), [warnings70.ged](https://gedcom.io/testfiles/gedcom70/warnings70.ged)                                                      | Accept a record-free dataset, exercise broad structure coverage and keep legal warning cases nonfatal.                                                                                                          |
| [escapes](https://gedcom.io/testfiles/gedcom70/escapes.ged), [long URL](https://gedcom.io/testfiles/gedcom70/long-url.ged), [notes](https://gedcom.io/testfiles/gedcom70/notes-1.ged)                                                                                | Decode five leading at signs to four, preserve interior pairs, avoid truncating long lines and distinguish shared notes from inline text.                                                                       |
| [xref](https://gedcom.io/testfiles/gedcom70/xref.ged), [voidptr](https://gedcom.io/testfiles/gedcom70/voidptr.ged), [extensions](https://gedcom.io/testfiles/gedcom70/extensions.ged), [extension record](https://gedcom.io/testfiles/gedcom70/extension-record.ged) | Handle absent and numeric identifiers, null pointers and unfamiliar records with nested data.                                                                                                                   |
| [Remarriage as one family](https://gedcom.io/testfiles/gedcom70/remarriage1.ged), [as two](https://gedcom.io/testfiles/gedcom70/remarriage2.ged)                                                                                                                     | Preserve each representation through editing. Never merge families solely because the partners match.                                                                                                           |
| [filename cases](https://gedcom.io/testfiles/gedcom70/filename-1.ged), [minimal70.gdz](https://gedcom.io/testfiles/gedcom70/minimal70.gdz), [maximal70.gdz](https://gedcom.io/testfiles/gedcom70/maximal70.gdz)                                                      | Classify paths without fetching. The inspected minimal archive has only gedcom.ged. The maximal archive has nine entries including a directory and `media/CharlotteBrontë.jpg`. Check case and Unicode exactly. |

**Legacy trap.** The sample transmissions in both the [5.5 PDF](https://gedcom.io/specifications/ged55.pdf) and [5.5.1 PDF, printed page 74](https://gedcom.io/specifications/ged551.pdf#page=74) declare **5.4**. Use them to test version dispatch. Build synthetic valid 5.5 and 5.5.1 examples from their own grammars and [5.5.1 errata](https://gedcom.io/gedcom551-errata/). Include a submitter, ANSEL accent bytes, wide characters in both byte orders, BLOB versus FILE, calendar escapes, LFCR and CONC near the physical limit.

**Generated negative and boundary tests.** Mutate fixtures one property at a time. Try a skipped level, duplicate definition, dangling pointer, malformed UTF-8, illegal 7 CONC, missing trailer, unsafe archive path, duplicate root and missing attachment. Check exact diagnostic codes and spans. For short inputs split at every byte boundary, then repeat with one-byte chunks and randomized partitions on larger files. Compare events and replay bytes with contiguous input. Exercise cancellation and each configured limit independently.
