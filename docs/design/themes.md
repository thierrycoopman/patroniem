# Patroniem themes

The visitor should be able to follow a family from a name to a household, from a household to an event, and from an event to the document that records it. Use the same names, dates, places and source references across those views. Carry the selected person and route back through the journey.

## Linde and Inkt in the preview

**Linde** is the reading theme. A warm ivory background and dark green ink frame generous serif names, a restrained sans serif for dates and controls, and family photographs with captions. Give a short family story room beside search on wide screens. On a person page, group each household under the couple’s names, with children in birth order. Let the document occupy the width it needs when opened.

**Inkt** is the research theme. Use near-black text, cool white paper, cobalt links, aligned years and fine horizontal rules. A result list puts namesakes, villages and partners in comparable columns. A timeline aligns events with dates and source links. Open the selected source alongside the timeline where space allows. Preserve readable type and touch targets at the densest setting.

The site chooses its default palette. Visitors can override it and change the type size through **Leesvoorkeuren**. The root size is 112.5% of the browser default. At a 16 px browser default this gives 18 px, with 20 px and 23 px options. Both themes support the same chart list and diagram controls and use the visitor's reduced-motion and forced-colour preferences.

A theme is a set of token values: ink, paper, surface, brand, accent, line, field edge, focus, shadow and overlay colours, plus the heading typeface and weight. Visitor pages, a person's pages, administration and the workshop all read the same tokens, and no stylesheet outside the token file writes a colour or a size of its own. Print styles retain the selected genealogy and readable evidence. [Design system](system.md) · [Tokens](../../src/ui/tokens.css) · [Family styles](../../src/family/family.css)

## What makes the experience recognisably Patroniem

- Keep the selected name and lifespan visible as the visitor explores. Give a concrete return action such as **Terug naar Marie**. When two namesakes share a year, show place and partner before asking for another click.
- Use the same compact date, place and role line in family lists, the timeline and the source view. A marriage record can lead to each visible participant. Opening a document preserves the event that led there.
- Use the shared components for person rows, household groups, source references, uncertain dates, chart controls and review choices. Themes define typeface and colour through tokens; the frame, the scale and the components stay the same in both. Keep semantic order, focus order and action labels consistent. [Design system](system.md)
- Give administration a stable workspace. Preview the actual visitor theme inside **Voorbeeld bekijken**. Never let a theme change access, hide evidence of uncertainty or choose which people are published.

## Remaining visual review

Review search, profile, family diagram, life events, a scan with transcription and a printable family sheet in both themes. Use a family with twelve children, two partners, an unknown parent, long surnames, repeated ancestors and one restricted witness. Repeat with no photographs. Test phone, tablet, desktop, high contrast, keyboard, 200% zoom and narrow reflow. Verify chart labels stay attached to their people after fonts load and printouts keep a household heading with its first member.

Observe which namesakes visitors confuse, whether they can explain the source of a date, and where they lose their place. Apply the [experience acceptance criteria](experience.md) to both themes before approving the default.

## Illustrated stories

Keep the story title as the only first-level heading. Markdown section headings, quotations, lists and horizontal rules follow the reading theme. Plain text keeps its paragraph breaks. When the menu no longer fits beside the family name it takes a row of its own. On a phone the menu button opens a grid with room for complete words.

Use the visible enlargement for an illustration and its cover when available. Keep the original caption and source link. Small scans retain their intrinsic size until the visitor chooses to zoom. Group photographs that share a paragraph into a responsive gallery, and keep the reading and keyboard order of the article. The publication projection decides which references are available.
