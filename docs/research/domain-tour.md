# Genealogy product tour

For Patroniem’s [first visitor and editor journey](../design/experience.md), the key question is how a family can verify a claim, revise it and decide what visitors may see. The implications below are proposals.

## Identify a relative and check the evidence

- [Genealogie Online](https://www.genealogieonline.nl/help/item.php/303) compares family publications monthly and lets researchers inspect possible matches. Patroniem should help visitors distinguish namesakes using dates, places and relatives. Leave identity decisions to editors who can inspect the evidence.
- [Open Archieven](https://www.openarchieven.nl/help/item.php/377?lang=nl) offers scans with optional source citations and directs readers to the holding archive when a scan is missing. Keep a citation and archive link readable even when Patroniem cannot display the image.
- [Belgian State Archives’ AGATHA guide](https://agatha.arch.be/help/Rijksarchief_gebruikershandleiding-genealogische-bronnen.pdf#page=6) distinguishes parish registers from civil records and supports searching by parish patron saint. Preserve the parish and register description as recorded alongside the modern municipality so another researcher can retrace the search.

## Revise and publish

- [Gramps Web](https://www.grampsweb.org/administration/sync/) previews changes to desktop and server records during synchronisation. For repeated GEDCOM imports, show the prior import, local correction and incoming value together so editors can see which work an update would overwrite.
- [Geneanet](https://en.geneanet.org/cemetery/) lets members request grave photographs from other contributors. One inscription can name several relatives. Review the image and its transcription separately before publishing either on a person’s page.
- [webtrees](https://webtrees.net/user/privacy/) supports restrictions on individual facts and whole fact types. Test Patroniem’s visitor preview with a public person whose restricted detail also appears in a source caption. Check the caption, search results and exports for accidental disclosure.

## Explore a family from one record

- FamilySearch lets researchers compare and attach one historical record to multiple people. In Patroniem, give a marriage act one stable reference. Show the couple, parents and witnesses with each role and the exact claim supported. An editor can link the act to several people while preserving disagreement about a particular date. [FamilySearch Source Linker](https://articles.familysearch.org/hc/en-us/articles/41702687041179-Using-Source-Linker-to-attach-a-record-to-multiple-ancestors)
- Open Archieven accepts a name with a year or period and shows the person's role in each record. Try “Marie de Wilde 1890-1910” in the prototype. Show interpreted dates as removable search filters. Preserve the original query when returning from a record. [Search help](https://www.openarchieven.nl/help/item.php/370)
- The chart range in webtrees includes lifespan, hourglass, relationship and map views. Gramps Web offers interactive maps and full-text discovery across different records. Test whether a visitor can follow a household through time and place while keeping one selected person. Add a new chart only when it answers a distinct question. [webtrees charts](https://webtrees.net/features/) · [Gramps Web features](https://www.grampsweb.org/features/)

Try the [family visualisation study](family-visualisations.md) to compare overlapping lives, follow two people across records and explore a place through its dated events.

## Scope for review

**Prototype.** Test a name and year search, two namesakes, a shared marriage record and a correction that conflicts with a later import. Give the visitor a way back to the exact person, event and scroll position. Include a witness who must stay private. Test the fallback when the scan cannot be shown.

**Later experiments.** Try a map of one family's moves, user-initiated archive searches and locally generated transcription drafts. Evaluate each against research time saved, clarity of provenance and risk of disclosure. External matching and automated publication require separate product decisions.
