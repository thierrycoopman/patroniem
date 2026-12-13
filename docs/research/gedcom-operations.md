# GEDCOM operations and record identity

Design proposal for the administration interface and a reusable import and export engine. All examples are fictional. The actions below operate on a private working revision. Publishing is a separate decision.

## What existing tools let historians do

Family Historian distinguishes comparing two records, matching branches and reconciling whole files. The historian can correct a proposed match and inspect individual fields. RootsMagic lets the user choose a group of people and categories of information for export. Family Historian also offers options for families left with a single member and for rich notes. These choices affect the meaning of the resulting file. [Family Historian comparison](https://www.family-historian.co.uk/help/fh7/featuresofthemergecomparedialog.html) · [RootsMagic export](https://help.rootsmagic.com/RM11/exporting-data.html) · [Family Historian export](https://www.family-historian.co.uk/help/fh7/exportgedcomfile.html)

Family Historian describes splitting a project by making copies and removing unwanted records. FamilySearch distinguishes undoing a recent merge from restoring a person after subsequent edits. Patroniem can make both tasks safer by creating a new output and preserving the preceding revision. [Family Historian split workflow](https://www.family-historian.co.uk/help/fh6/howto_splitoffpartofafile.html) · [FamilySearch merge recovery](https://articles.familysearch.org/hc/en-us/articles/41820575160731-How-do-I-undo-a-merge-in-Family-Tree)

## Give each task a distinct outcome

| Dutch action                 | Question the user is answering                         | Result                                                                          |
| ---------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Bestanden vergelijken        | What differs between two files?                        | Read-only report, including unrecognised data and uncertain matches             |
| Stamboom bijwerken           | What changed since the last file from this researcher? | Three-way comparison against that source's reviewed baseline                    |
| Stambomen combineren         | Which parts of these two trees overlap?                | Draft with separately reviewed matches, retained alternatives and new records   |
| Dubbele personen samenvoegen | Do two profiles describe one person?                   | One active profile, preserved identities and a reversible decision              |
| Persoon opsplitsen           | Were facts about two people entered on one profile?    | Two profiles with evidence, relationships and identifiers reassigned explicitly |
| Samenvoeging herstellen      | How do I reverse an earlier merge?                     | A new corrective revision that accounts for subsequent edits                    |
| Familietak opslaan           | Which part of the tree should a relative receive?      | A new, filtered file and a private report of omissions                          |
| Stamboom opdelen             | How do I create two independent files?                 | Two individually validated exports, with shared members and cut links explained |

### Recognise a person across files

In GEDCOM 7 the cross-reference in `0 @I17@ INDI` is local to the document. `UID` identifies the recorded structure, `EXID` identifies a subject in an issuing authority's namespace, and `REFN` is assigned by the user. Preserve incoming UIDs exactly. Two different structures can describe the same person. [FamilySearch GEDCOM 7, §§ 1.3 and 3.3.4, EXID, REFN and UID](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html)

Use an opaque internal ID per entity. Keep the original file digest, record position, original pointer and source lineage separately. During a new import, first check reviewed mappings and durable IDs with their issuing authority and record type. Detect ID collisions, inconsistent evidence and regenerated identifiers. Treat legacy RFN, RIN, vendor IDs and apparently stable cross-references as hints within a verified exporter lineage. A bare pointer never authorises a match. Keep raw values alongside search keys.

Generate candidates using multiple indexes over names, date ranges, places and relatives. Limit common-name groups using additional evidence and disclose truncated results. Compare particles, patronymics, married names, approximate dates and historical place spellings without rewriting them. Distinguish shared relatives from independently corroborating evidence. Explain suggestions in plain language, for example “Zelfde ouders en geboortedatum. Andere geboorteplaats.” Never merge on a score alone. Store rejected pairs with the evidence revision so a new source can justify reopening the question.

### Combine files and repair duplicates

1. Select the source and scope. Check whether it is an update, a different researcher's work or an excerpt. Show an identity review before proposing fact changes. A record absent from a later file is never sufficient evidence for deletion.
2. With no common baseline, retain independent assertions and show disagreements. For repeat imports, compare the last reviewed source value, the current local value and the incoming value for each claim. Store the reviewed incoming baseline separately from the chosen local value. A subsequent unchanged file should preserve the editor's decision.
3. Keep the two identity summaries visible while scrolling. Lead with differences and put matching evidence behind “Toon overeenkomsten”. Offer “Dezelfde persoon”, “Twee personen” and “Later bekijken”. Only after identity is resolved, offer field choices such as “Beide bewaren” with a separate preferred display value. Show an inline source and a before/after household for each changed relationship. Stack the two values under each field on narrow screens.
4. Link each retained assertion to its evidence. Preserve multiple unions, child order, adoption roles, witnesses and repeated events. Check for duplicate family records separately. Shared partners can marry more than once. Two records for one person can carry different relationships to the same event. Check every incoming reference, including those from people outside the displayed household.
5. Before applying, show affected people, links, restrictions and unresolved decisions. Block self-parenting, ancestry cycles and incompatible role changes. Keep ambiguous components in review. Restrict both sides when privacy evidence conflicts. Retain the old internal ID as a historical alias and recheck visibility before any public redirect.
6. To undo, compare the pre-merge pair, merged result and latest state. Restore original assignments where unchanged. For later additions, ask which person each item concerns. When splitting a profile without a prior merge, create a second ID and assign every claim, source link, participant role and identifier. A shared document can support both people. An ambiguous identifier must return to review before another import can use it.

**Example.** Two cousins named Jan de Smet have the same baptism year. One baptism record names a different mother. Mark them as distinct, then link the shared grandparents once. If an earlier merge combined them, restore the original profiles and explicitly assign a marriage added since the merge. Verify that neither cousin inherits the other's children.

### Extract a branch or generate two files

Start with a person and choose ancestors, descendants, a connected group or a manual selection. Specify generation depth and whether to include partners, siblings, adoptive links and partner ancestry. Default partner inclusion to the partner alone. Mark people added by each option in a searchable preview. A short summary such as “Drie generaties, met partners, zonder hun ouders” is easier to verify than a large graph.

1. Select the permitted graph for the audience first. Use the approved public projection for sharing by default. A full private research export requires a separate administrator decision and reauthentication. Recheck restrictions immediately before file delivery.
2. Traverse the chosen relationships with cycle detection and a remaining-depth budget per person. A repeated ancestor reached later by a shorter path can still expose more permitted ancestors. Emit each person once. For two outputs, let the user review overlap, people in neither selection and links crossing the boundary. Offer explicit inclusion in both or assignment to one side.
3. Retain meaningful family groups and rebuild both directions of membership. Review families left with one member if they carry events or evidence. Never infer a new partnership from a selection. Retain supporting citations, sources, repositories, approved shared notes and media recursively. Stop traversal at references to unselected people. A witness link must never silently import another branch.
4. Rebuild the header and submitter information for the chosen profile. Check free text, thumbnails, captions, file names, URLs, contacts, opaque extensions and identifiers separately. Suppress unreviewed content in shareable exports. Keep skipped material in the private original and report the loss privately. Keep the review report outside the delivered archive.
5. Assign fresh file-local pointers. Rewrite typed pointers only. Preserve literal text containing pointer-like characters. Handle missing targets according to the chosen version and report any loss. Validate every outgoing reference, media path, extension declaration and version rule, then reimport each output into a temporary workspace. Compare the resulting graph to the intended selection. [GEDCOM 7 syntax, pointers and record structures](https://gedcom.io/specifications/FamilySearchGEDCOMv7.html)

An exported branch can later return with changes. Keep a private export manifest containing the revision, selected identities, exclusions and baseline. When that file returns, ask the editor to identify its source. Use the manifest to narrow the comparison. Omission of an excluded relative carries no deletion intent.

## Proposed operation interface

Use one revision-bound plan for the import wizard and offline tools. The engine owns traversal, matching, permissions, previews and format validation. Use explicit operation types for compare, reconcile, merge, separate, restore and extract. Each operation has its own validated inputs. The following illustrates a branch export.

```ts
const plan = await operations.prepare({
  kind: 'extract',
  revision: 'rev-31',
  root: 'person-82',
  direction: 'ancestors',
  generationsAboveRoot: 3,
  partners: 'direct-only',
  audience: 'approved-public',
  format: 'gedcom-7.0',
})

const preview = await operations.preview(plan.id)
// After the administrator reviews this specific preview
const output = await operations.apply(plan.id, {
  expectedPreview: preview.digest,
  requestId: 'export-42',
})
```

For manual review, save choices against stable issue IDs and recompute the affected preview. Page through large reviews and resume where the editor stopped. Comparison produces a report only. Extraction creates a private download. Mutating operations create a draft. Bind the plan and download to the authorised actor and site. Check permissions, input digests, revision and current restrictions at apply time. A stale plan requires a refreshed preview. An idempotent retry returns the original job. Keep partial work invisible and expire generated downloads.

This approach adds storage for plans and snapshots. It allows one review workflow to survive interruptions and makes later corrections explainable. Keep everyday actions short by hiding advanced options behind “Meer opties”. An expert can inspect source lines without exposing format terminology during ordinary editing.

## Acceptance cases

- Two unrelated files both use `@I17@`. Preserve both people. Renumber every pointer in an otherwise identical file and confirm reviewed durable matches survive.
- Reject a false match between same-name cousins. Import the file again, then introduce genuinely new evidence. Confirm the decision persists until review is warranted.
- Keep a local correction when a source repeats a rejected value. When a third version changes the same field again, show all three values.
- Merge profiles spanning two marriages, an adoption and a witness role. Restore after a later edit. Verify the retained assertions, descendants, privacy restrictions and source mappings on each side.
- Extract a branch containing a repeated ancestor, a shared citation, a restricted witness and a photo caption naming a living relative. Reimport the file and verify no broken references, duplicate ancestor or private strings in the payload, archive paths or metadata.
- Split a tree with shared grandparents into two files. Confirm the reviewed overlap, counts and cut links. Recombine both with reviewed mappings and verify shared identities occur once. Compare to the approved union, accounting explicitly for excluded data.
- Interrupt a large import, resume, replay the apply request, then simulate a simultaneous edit and a new privacy restriction. Confirm a single committed revision, refusal of stale changes and suppression of the affected download.
