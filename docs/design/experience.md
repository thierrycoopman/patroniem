# Patroniem experience specification

All examples are fictional. Use the same family in browser tests and usability sessions so design changes can be evaluated against the same tasks.

## Current preview

Visitors can search by name, period, place and immediate family, compare two results, and follow profiles, household links and source records. Ancestor and descendant diagrams share a list mode. The explorer also provides a pedigree, fan chart and a bounded relationship path. The current public tree loads once and uses indexed search and relationships in the browser.

The administration site includes a Dutch guide, guarded editing, a saved-draft preview, publication history and explicit withdrawal. Editors can prepare drafts and tighten visibility. Administrators publish, restore versions and backups, and access the optional private archive. The offline workshop includes inspection, comparison, merge and split, branch extraction, conversion and a short undo history. Its Research view can follow timeline anchors and print.

The remaining sections describe the target workflows and acceptance exercises. Durable import queues, a side-by-side evidence reader, competing assertions, and the participant studies below are design work for later releases. [Roadmap](../roadmap.md)

## What stays in view

Each screen should answer three questions at a glance. Whose record am I reading? How did I get here? What will happen if I choose this action?

Start with a person's close family. Keep a second generation within reach, with full evidence one step deeper. A sprawling diagram makes a poor starting point for someone holding a marriage certificate and trying to identify a great-grandmother. A household gives them names, places and dates they can recognise. A diagram earns its space when they want to follow a branch.

Use the family name and an unobtrusive site mark in the header. Public navigation reads **Zoeken**, **Familienamen**, **Plaatsen**, **Verhalen**. Keep **Beheer** separate: it sits in the footer, outside the visitor menu. Administration uses the same header as the site. There it shows a visible **Beheer · Privé** marker with the signed-in identity when shown, **Website bekijken**, the publication state and **Afmelden**. Use **Opgeslagen als concept**, **Wacht op nakijken** and **Gepubliceerd** as distinct states with timestamps. The visitor preview renders the actual public data projection. On narrow screens, **Menu** shows the current administration section and opens the grouped navigation. Selecting a destination returns focus to the page content. Escape closes the menu and returns focus to its button.

## Walk through a family

### Find the right person

1. The homepage asks **Wie zoekt u?** Give the field an explicit label **Naam of familienaam** and a **Zoeken** button. Include a plain alphabetical route. Submitting with Enter must work before interactive code loads.
2. Searching for “Marie de Wilde” yields two namesakes. The first is “Marie de Wilde · 1874–1942 · Lokeren · partner van Jozef Maes”. The second is “Marie de Wilde · ca. 1875–1938 · Zele · partner van Pieter De Smet”. Align names, years and place for scanning. Underline the name link. Show the matched alternative spelling where relevant.
3. Offer **Plaats**, **Geboren rond** and **Naam van partner of ouder** under **Zoek nauwkeuriger**. Show active restrictions with labelled removal controls. On zero results, offer to remove a specific restriction with the resulting count. Use explicit pagination with a visible range. Restore the query, filters, page, scroll and focused result on Back.
4. **Vergelijk** selects up to two people for a read-only comparison. Pair equivalent facts vertically by category on phones. Give each value its person's name and place. Keep the two original profile links available. Do not expose a merge action here.

### Read a profile without losing context

Every tab of a person starts with the same compact identity bar: portrait, name, lifespan, village and family branch. On a wide display the main column gives what is known about the person, then each household, stories and sources; a context column on the right holds the large portrait, parents and siblings. On a narrow screen that column follows the first section. A source opens beside the selected event when both columns can retain readable widths. Below that width, open a dedicated source view with **Terug naar huwelijk van Marie** and restore focus to the citation. Each source and event has a stable deep link.

| Question                     | Default answer                                                 | Further detail                                              |
| ---------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------- |
| Is this the right Marie?     | Name, approximate lifespan, places, parents and partners       | Original spellings, alternate names, cited evidence         |
| Who belonged to this family? | One section per partnership, each with children in birth order | Marriage, divorce, adoption, witnesses and sources          |
| What happened when?          | Date, event, place and linked participants                     | Transcription, scan, citation and differing accounts        |
| How certain is it?           | “rond 1874”, “tussen 1873 en 1875”, “bronnen verschillen”      | Original wording and the sources behind each interpretation |

Use the same family grouping for a single known parent, several partners and adoptive relationships. Allow each person to appear in each relevant context. A family with 18 visible children shows the first six in order and **Toon alle 18 kinderen**. Expanding keeps the first visible row in place. Deep links reveal the requested child directly. Compute all counts and ordering from visible data. Hide empty groups and omit any gap that could disclose a protected relationship.

### Explore a year and compare records

On **Levensloop**, open **Wie leefde toen?** to compare a person's lifetime with close family, grandchildren and named participants in dated sources. The ordinary chronology stays in place. Choose a recorded event to see the roles its source lists. Moving the slider to another year clears the selected event. Follow the source and use the return link to reopen the same timeline event. On narrow screens the dates and text remain available without the chart.

A shared calendar year cannot prove attendance. A lifeline requires ordered, unqualified birth and death years. Preserve uncertain or missing dates as text. Offer the comparison only when the focus and at least one other person have usable dates.

Within a source, **Wie zien we terug?** places the recorded roles of shared participants beside one another. Only people explicitly associated with both published sources qualify. **Hoe zijn ze verwant?** lets the visitor select two people named in a record and trace up to eight links in the published tree. The connection comes from the tree and can be absent, even for a witness. Keep the private workshop separate from these visitor views.

[Design study and further trials](../research/family-visualisations.md)

### Follow a branch

**Stamboom** opens on Marie. **Voorouders** and **Nakomelingen** set direction. The default ancestor diagram has three generations including Marie. In the descendant view, group large families into expandable households. Limit initial rendering to a readable slice and fetch adjacent branches on demand.

- Use real links for people, separate buttons for **Toon ouders van …** and **Maak … het vertrekpunt**. Clicking a name opens the profile. Expanding a branch keeps the current person anchored. Recentring adds a history entry and retains **Terug naar Marie**.
- Highlight the selected path with line weight and text. Give repeated ancestors a cross-link labelled **Ook in deze tak**. Stop on repeated traversal of the same path and distinguish confirmed pedigree collapse from an invalid parent cycle in private diagnostics.
- **Als lijst** presents the same people grouped by generation, household and relationship. On phones start here. Switching views keeps the same person, direction and expanded branches. Provide zoom buttons, **Alles in beeld** and **Terug naar vertrekpunt**. Allow ordinary page scrolling over the chart.
- **Hoe zijn ze verwant?** shows a short explanation and numbered links such as “Marie → haar moeder Anna → Anna’s broer Karel”. Give each step its evidence. Describe a path directly when a kinship term is ambiguous. Use “Binnen de gekozen generaties is geen verbinding gevonden” for an unsuccessful bounded search. Show an alternative path only when fully visible.

## GEDCOM-werkplaats

Lead with **Verder werken** when there is a saved task. Otherwise ask **Wat wilt u doen?** Present the most frequent tasks first. Each choice explains the outcome in one sentence.

| Entry in Dutch                 | Outcome                                                                  | Key decision                            |
| ------------------------------ | ------------------------------------------------------------------------ | --------------------------------------- |
| Bestand controleren            | A private report of unreadable text, broken references and compatibility | “Klopt de schrijfwijze van deze namen?” |
| Stamboom bijwerken             | A reviewed draft from a known or new source                              | “Is dit de hele stamboom of een deel?”  |
| Dubbele personen samenvoegen   | One proposed identity with its facts and links                           | “Gaat dit om dezelfde persoon?”         |
| Twee personen uit elkaar halen | Two separately identified people with reassigned facts                   | “Bij wie hoort dit gegeven?”            |
| Familietak opslaan             | A separate file of selected relatives and supporting records             | “Wie wilt u meenemen?”                  |
| Bestand omzetten               | A new file with a format and loss report                                 | “Met welk programma wilt u dit openen?” |

Editors can prepare changes, withdraw content and request review. Administrators approve disclosures, restore drafts, export the private archive and publish. Explain these limits at the start of the task. Keep diagnostic codes, raw tags and record numbers under **Technische details**. Give each issue a plain-language explanation, affected record and next action.

### One decision at a time

Use a full page for review. The default queue groups changes by person or household. A compact index on wide screens shows **Aandacht nodig**, **Later bekijken** and **Afgehandeld** with counts. Within each group, show one actionable conflict at a time and collapse identical facts. Retain the position after opening a scan or returning from a break.

> **Marie de Wilde · 1874–1942**<br>
> **Waar is Marie geboren?**<br>
> Vorige import — Lokeren<br>
> In Patroniem — Eksaarde · Bekijk geboorteakte<br>
> Nieuw bestand — Zele · Bekijk bron<br>
>
> Mijn versie behouden · Nieuwe versie gebruiken · Beide bewaren · Later bekijken

After selection, show the proposed sentence as it will appear. **Beide bewaren** keeps the two sourced assertions and asks which should be displayed first, with an option to leave the matter disputed. **Keuze opslaan en volgende** advances only after acknowledgement from the server. **Vorige beslissing** allows revision. On a stale edit, keep the proposed choice visible and explain who changed the record and when. Require a fresh decision for the changed facts.

For a long import show completed stages and measured counts, such as “12.430 van 42.000 personen gecontroleerd”. When the total is unknown use the current action. Once the upload is durable, say **U kunt dit venster sluiten. Ga straks verder via Beheer.** Include **Pauzeren**, **Verdergaan** and **Stoppen** where supported. Cancelling explains which saved decisions remain. Reopening after session expiry requires signing in again.

### Three different meanings of splitting

1. **Undo a recent merge.** In **Vorige versies**, choose **Samenvoeging herstellen**. Preview both previous people, restored relationships and later changes. Ask where later edits belong when ambiguous. Preserve subsequent research.
2. **Untangle two lives.** Use **Twee personen uit elkaar halen**. Give each person a recognisable temporary label, such as “Marie uit Zele” and “Marie uit Lokeren”. Assign each event, relationship, citation and media link via labelled choices. Keep an **Nog te verdelen** tray. A shared document can support both people. Show each resulting household and the number of unassigned links before applying. Block unresolved required links.
3. **Copy one branch.** Choose a starting person, direction, generation limit and whether to include partners, siblings, citations and media. Preview people at the boundary, excluded relationships, media size and compatibility issues. **Familietak opslaan** creates a copy and leaves the original tree intact. Show who can read the resulting file before download.

For merging, first compare parents, partners, children, places, events and sources. Explain evidence for and against the match. **Dit zijn twee personen** records a rejected suggestion. **Ik weet het nog niet** defers it. Ask for explicit confirmation after previewing the combined household, conflicting facts, old links and effective restrictions. Never preselect identity decisions. A stricter privacy setting stays in force after a merge, split or undo.

### Edit the site without learning YAML

**Beheer → Website** groups settings as **Startpagina**, **Menu**, **Stamboom**, **Vormgeving** and **Talen**. Use labelled controls with examples. For **Aantal zichtbare generaties** show a live miniature of the same fictional family at each allowed value. For menu order provide **Omhoog** and **Omlaag**. Each inherited setting shows its effective value and **Standaardwaarde herstellen**.

Generate constraints and defaults from the versioned schema. Let the presentation layer define groups, examples, field order and previews. Display schema errors beside fields and in a linked summary. On a failed manual import, retain the previous working configuration. Offer the exact YAML path and line to advanced users. Preview desktop and phone layouts with public-safe data. Show a short change summary before activation and allow rollback by revision. A site setting cannot override record privacy.

## Target component contracts

Use accessible primitives and semantic tokens. Keep the family-specific behaviours in reusable components. The examples below define design boundaries for implementation.

| Component      | Receives                                                                  | Emits and guarantees                                                                        |
| -------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| PersonSummary  | Projected identity, display name, qualified dates, contextual relatives   | Stable profile link. Full name wraps. Optional comparison is a separate control.            |
| Household      | Ordered visible members, relationship roles, expansion cursor             | Expand or restore focus by member ID. No inferred totals.                                   |
| BranchExplorer | Visible graph slice, focus ID, direction, expanded paths, view mode       | Expand, centre and change view independently. List and diagram use identical links.         |
| EvidenceDetail | One fact, competing statements, source references, return target          | Open source and return to invoking fact. Preserve original date qualifications.             |
| DecisionReview | Task ID, revision, competing values, evidence, permitted decisions        | Save or defer one choice. Keep edits on network failure and recheck revision on retry.      |
| ImpactPreview  | Before and after summaries, blocked items, effective privacy, output type | Confirm a specific revision. Distinguish saving a draft, downloading a copy and publishing. |
| SettingField   | Schema path, translated hints, effective and inherited values, errors     | Propose a typed change, reset or navigate to validation issue.                              |

Use native headings, lists, forms and tables for their intended meanings. Reserve dialogs for brief confirmations. Keep a persistent status message for consequential actions. Pair source scans with a readable transcription where available. Print the selected branch with its title, generation labels, dates, source references and page breaks between households.

## Acceptance before visual sign-off

- Use the preview’s 18 px base size at a 16 px browser default, with readable line lengths, tabular numerals for years and at least 44 × 44 CSS px action targets. Give dates and surnames enough contrast to scan. Use a restrained serif for names, a humanist sans for controls and a single emphasis colour for the selected lineage. Avoid a separate bordered card around every fact.
- Target WCAG 2.2 AA. Test at 320 CSS px, 200% zoom, 400% browser zoom on a 1280 px viewport, increased text spacing, reduced motion and forced colours. Ensure focus remains visible beneath sticky controls. Provide full keyboard, VoiceOver and NVDA journeys. Announce stage changes and saved decisions without announcing every parsed record. [WCAG 2.2](https://www.w3.org/TR/WCAG22/) · [W3C guidance for older users](https://www.w3.org/WAI/older-users/)
- `e2e/accessibility.spec.ts` guards the part a machine can check: axe-core on the main visitor and administration pages at desktop and phone width, a distinct title for every page, focus and an announcement after navigation, an error that is visible and leads to its field, the save bar never covering the focused field, and reflow at 320 px with the largest reading size. It does not replace the journeys with VoiceOver, NVDA and Windows High Contrast named above: do those by hand before sign-off.
- Rules the interface follows so those checks keep passing: a field or button boundary uses `--edge` (at least 3:1), never `--line`; the focus ring is the global two-tone `:focus-visible`, never `currentColor`; a selected item carries `aria-current` or `aria-pressed` and is listed in the `forced-colors` block in `src/styles.css`; a page names itself in its `h1` (administration: `h2`), which becomes the tab title, with `data-title` for a sub-page; a link that opens another tab says so with `t.common.newTab`.
- Test a long surname, two namesakes, missing dates, a disputed birthplace, a repeated ancestor, a witness, a restricted child, three partnerships, 18 children and a deep branch. Check that the diagram, list, public search, print and preview disclose the same permitted facts. Repeat with long translated labels.
- Observe at least five older Dutch-speaking visitors. Four of five should independently find the intended Marie, trace her maternal branch, cite the source and return to the original search result. Record misclicks, lost context, requests for help and the words participants use.
- Observe at least three hobbyist editors. Each should resume a paused import, defer a doubtful match, correct a mistaken merge, select a branch for copying and explain who can see the result. Require zero unintended publications, destructive changes or accidental downloads of private material. Retest any failed task after revision.

The first prototype should compare two approaches to reading the same household. One opens on a household list with an optional diagram. The other opens directly on the three-generation diagram with an equivalent list. Alternate the starting order across participants. Choose the default using correct identifications, independent return to the starting person and observed confusion. A large screen alone does not establish a preference for a diagram.
