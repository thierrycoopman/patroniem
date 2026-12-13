# Exploring a family through time and evidence

**Design study, December 2026.** [Open the interactive Dutch study](family-time.html) from a local checkout. It uses seven selected people and existing illustrations from the fictional [demo](../../server/demo.ts). It has no import, server connection or publication controls. The study is independent of the [visitor implementation](../design/experience.md#explore-a-year-and-compare-records).

**Start with “Wie leefde toen?” in Levensloop.** A visitor looking at the 1910 photograph can ask whether Marie's mother was still alive. Anna lived until 1920. The caption identifies Marie, Jozef and Alice. It tells us nothing about whether Anna was there. A single view can make both answers clear.

## Try three moments

1. **1910 · Familiefoto.** Read across the family. A line shows a life, an open circle marks an overlap with the year, and a filled circle marks someone the selected source names. The last column says which is which. On a phone the names, dates and answers stand alone. Alice was six or seven. The year alone cannot tell us her exact age.
2. **1898 · Huwelijk.** Switch back to the wedding. Open **Wie zien we terug in de akte en op de foto?** Marie goes from bride to mother, Jozef from groom to father. Follow the witness question to see how Karel connects through Marie's mother Anna. Keep the words of the record separate from the family links.
3. **1926 · Kleinzoon Leo.** Go back one year with the arrow key, then return to Leo's birth. Three generations overlap. A tree shows the line through Albert. The dates show how much of Leo's childhood fell within Marie's lifetime. Whether they ever met is a different question.

## Where the questions belong

Keep **Gezin** as the starting point for the study and retain the existing [household versus diagram exercise](../design/experience.md#acceptance-before-visual-sign-off). Avoid a new top-level gallery or another profile tab. The [existing profile](../../src/family/Family.tsx) already has a place for each question.

### 1. Levensloop → Wie leefde toen?

Leave the single-person chronology visible by default. From a dated event, offer a family view centred on the same event. Keep the selected person's name, lifespan and return link visible. Use a short list of relatives, plus people explicitly linked to this record. Keep rows stable while the year changes. Offer further relatives on demand. A selected year and a selected source are separate choices, since two events can occur in one year.

**Proposed view** `familyAt(graph, focusId, year, sourceId?)` returns dated rows, overlap labels and optional source roles. For Marie in 1910, the row for Anna has an overlap and no photo role. This is the broadest first investment because even a tree with no photographs can support comparisons of dated lives. With only one usable life, stay with the [existing timeline](../../src/family/Timeline.tsx).

**Playful variation.** Let visitors switch from calendar year to **Op dezelfde leeftijd**. Jozef was 26 at his wedding. Albert was 25 or 26 when Leo was born. Line up two generations around an age and invite the visitor to open the two events. Omit unsupported comparisons. No visitor birth date is needed.

### 2. Bronnen → Wie zien we terug?

On a [source page](../../src/family/Evidence.tsx), offer one other published record with a shared participant. Align the same people across both records, with a role at each end. On a phone, read each pair in sequence. Keep both citations and the return to the original event. Offer **Hoe zijn ze verwant?** next to a named person, with a small explanation or the existing [relationship path](../../src/family/Kinship.tsx). A witness can be unrelated.

**Proposed view** `compareSources(graph, leftId, rightId)` returns shared people, each record's own roles and both citations. For the marriage and photo, join only Marie and Jozef. Use the [graph's](../../src/family/graph.ts) `sourcesOf` to find candidates and intersect explicit participant IDs in the current publication. A common register can contain unrelated entries. Show generic citation links when the evidence only supports a shared reference. Suppress the comparison when no suitable pair exists.

This is the most distinctive idea for a curated family album. Test it as a continuation of the timeline. It depends on editorial detail that many imports lack.

### 3. Plaatsen → Lokeren door de jaren heen

Add a chronological list alongside the [place directory](../../src/visitors/Directory.tsx). Put the two dated Lokeren records on one small strip. Selecting both opens the same comparison. Offer stories through their linked people, such as **Verhalen over Alice**. A story about Alice does not by itself establish where she lived.

**Proposed view** `placeChronicle(graph, place, period?)` returns dated entries with source links and a separate undated list. Show the wedding once when three people reference that same act. Keep distinct events from one register separate. Keep the original place spelling. With sparse records, the ordinary list suffices. The [visitor model](../../src/model.ts) has place strings and no coordinates. The [historical map assessment](historical-maps.md) identifies reusable layers. Location matching still needs review. Birth, marriage and death locations alone cannot establish a migration route.

## A different puzzle in the private workshop

The [GEDCOM 7 workshop example](../../src/workshop/example.ts) is a separate fictional dataset. Its six people include two entries for Marie de Wilde. Both say **12 May 1874**. Five entries have no recorded death date. Plotting complete lifetimes here would invent most of the picture.

After [choosing a possible match](../../src/workshop/ui/MatchList.tsx), line up the claims before the [merge decision](../../src/workshop/ui/MergeSplitPanel.tsx). Start with **Waarom verschillen de geboorteplaatsen?** Reveal the evidence for each entry independently.

| Field          | First entry               | Second entry   | Reading           |
| -------------- | ------------------------- | -------------- | ----------------- |
| Name           | Marie de Wilde            | Marie de Wilde | Same spelling     |
| Birth          | 12 May 1874               | 12 May 1874    | Same recorded day |
| Birthplace     | Lokeren                   | Eksaarde       | Different claims  |
| Birth citation | Geboorteregister Lokeren  | None linked    | One lead to check |
| Marriage       | Jozef Maes, 1898, Lokeren | Unrecorded     | One-sided detail  |
| Occupation     | Unrecorded                | Weefster       | One-sided detail  |

A missing occupation is different from a conflicting place. On phones, keep the field heading above the two labelled values. Let the historian open the citation and defer a decision. A register title alone cannot settle the birthplace. Never join these entries to each other or to the visitor demo just because names or dates coincide.

## What recent work adds

- [Topographic Lifeline Maps, STAG 2025](https://doi.org/10.2312/stag.20251320) combines life events, family structure and visual cues for uncertain dates. Participants rated the technique more helpful than the comparison design, with similar task performance. Earlier [TimeNets research](https://vis.stanford.edu/papers/timenets.html) found benefits for temporal tasks. Try the shared time scale first. Test whether a visitor can read it before adding curved paths or terrain.
- [FamilySearch's November 2026 portrait view](https://articles.familysearch.org/hc/en-us/articles/41721237374747-About-the-new-portrait-view-in-Family-Tree) lets people expand siblings and keep several family lines open. For Patroniem, the useful interaction is to reveal Anna's brother beside the act without moving Marie out of view.
- [MyHeritage's timeline](https://www.myheritage.com/help/en/articles/12889322-what-is-the-family-tree-timeline-and-how-do-i-use-it) already supports overlapping lives and ages. [Gramps Web's map](https://www.grampsweb.org/user-guide/map/) combines time filtering with historical geography and requires coordinates for markers. Patroniem can make the record behind each discovery the next step, including when place data is incomplete.
- [FamilySearch's discovery activities](https://www.familysearch.org/en/discovery/) include an ancestor calendar. A small **Op deze dag** link in a story could resurface the wedding on 18 April. Only use an explicit day and month. Avoid a daily feature that is often empty.

## Constraints for a product trial

- Use the [published projection](../../server/publication.ts) throughout. The offline workshop has a separate private graph. Never derive visitor suggestions, totals, connecting lines, gaps or cached selections from that graph. Revalidate the selection after a publication change. Test living, unknown, withdrawn and restricted people, including linked sources, paths and images.
- The [GEDCOM bridge](../../src/workshop/bridge.ts) can attach **Huwelijk** to both partners and leave a register's own date and place empty. The dated fact belongs to the event. Imported sources start unapproved. Never infer a bride, witness, presence or kinship from a citation, name, photograph or document-local identifier.
- Preserve recorded qualifications such as **rond 1875**. The first year used for sorting cannot establish a lifetime. Distinguish certain overlap, possible overlap and insufficient dates. Show original text for ranges or missing endpoints. Never fill gaps with an assumed lifespan. The study deliberately uses only known years.
- Keep the same rows, labels and source links in both themes and on narrow screens. Put production copy in the Dutch catalogue. Test keyboard operation, enlarged text, forced colours and screen readers. Retain the selected event, year, scroll and focus on return. No autoplay or drag-only control.
- Compare the current timeline with this study in alternating order with five older Dutch-speaking visitors. Ask who was alive in 1910, whom the caption identifies, how Karel was related and where the evidence came from. Aim for four independent completions including the return to Marie. If anyone infers presence solely from a lifespan, revise the labels and retest. These are proposed exercises, with no participant results yet.
