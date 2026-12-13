# Patroniem design system

Patroniem's visitors and editors are often older and not at home with software. The interface serves them with large type, generous targets and plain words. The design system keeps those choices from turning into clutter: one frame, one scale and a small set of components, used the same way on every page. A page should look calm because it repeats what the visitor has already learned.

The system is plain CSS and a few React components. A theme changes tokens only.

| File                                                           | What it holds                                                                        |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [`src/ui/tokens.css`](../../src/ui/tokens.css)                 | Every size, weight, colour, radius and shadow, for both themes                       |
| [`src/ui/base.css`](../../src/ui/base.css)                     | Element defaults: headings, links, the focus ring, reduced motion                    |
| [`src/ui/layout.css`](../../src/ui/layout.css)                 | The page frame: header, footer, page heading, sections, the context column           |
| [`src/ui/components.css`](../../src/ui/components.css)         | Button, link, person row, avatar, row list, field, card, empty state, paging, dialog |
| [`src/styles.css`](../../src/styles.css)                       | Visitor pages, composed from the above                                               |
| [`src/family/family.css`](../../src/family/family.css)         | A person's pages, the family tree and sources                                        |
| [`src/admin/admin.css`](../../src/admin/admin.css)             | Administration: forms, section menu, editing tools                                   |
| [`src/workshop/workshop.css`](../../src/workshop/workshop.css) | The GEDCOM workshop                                                                  |

## Rules

1. **Use a token.** A stylesheet outside `tokens.css` does not write a font size, a weight, a colour, a radius or a shadow as a literal value. Spacing uses the `--space-*` steps. The two theme swatches in **Beheer → Website → Vormgeving** are the one exception, because they show each theme's own colours.
2. **One left edge.** Every page starts at the same left edge, including stories and sources. Text is never centred to fill a wide screen. Three widths share that edge: the frame (`--frame`), lists and forms (`--measure`), and long reading text (`--measure-reading`).
3. **Lines before boxes.** A list is a column of rows separated by a hairline. A group of fields is a rule with its name. A box (`.card`) is kept for the few things that are objects in their own right: a branch, a task on the overview, a dialog, a sign-in.
4. **One of each.** A person in a list is always `.person` (`PersonRow`). A link that stands alone is `.link`; the way back is `.back`; an action is `.btn`, and a view has at most one `.btn.primary`. Do not restyle these inside a page.
5. **Context goes right.** When a page has a main subject and related material (parents and siblings, the people in a story, the people named in a source), the related material sits in a column on the right (`.with-rail`) and follows the main text on a narrow screen.
6. **Arrows mean something.** A chevron at the end of a row opens that item. An arrow to the right follows a link to "more" or "all". An arrow to the left goes back. Arrows are icons, never typed characters.
7. **Targets and text scale together.** Sizes are in `rem`, so **Leesvoorkeuren** scales type and spacing together. A control that stands alone is at least 44 px in both directions at every reading size.

## Tokens

**Type.** Two families: DM Sans for controls, labels, dates and lists; Source Serif 4 for headings and long reading text in Linde. Inkt uses the sans for headings. Eight sizes: `--text-xs` (15 px at the default root of 18 px) for labels in capitals, `--text-sm` (16.5) for the line under a name and help text, `--text-md` (18) for body and controls, `--text-lg` (21) for reading text, `--text-xl` (25), `--text-2xl` (32), and the fluid `--text-3xl` and `--text-4xl` for a page title and the home page question. Three weights: regular, medium, strong. Four line heights: tight for headings, snug for rows and controls, normal for body, relaxed for reading.

**Space.** Nine steps from `--space-1` (a quarter of the root size) to `--space-9`. `--page-top` and `--section-gap` set the distance from the header to the page and between sections; both shrink on a phone.

**Colour.** `--ink` and `--muted` for text; `--brand` for links and actions and `--on-brand` for text on it; `--accent` for the small rule above a label and for a quotation; `--paper` for the page and `--surface` for fields and cards; `--line` for hairlines and `--edge` for the boundary of a field, which must stay visible for low vision; `--focus` for the focus ring; `--danger` and `--warning` with their tints for messages. `--tint`, `--tint-strong` and `--brand-line` are mixed from brand and paper, so a theme gets them for free.

**Shape.** Three radii: `--radius-sm` for a chip or a hover fill, `--radius-md` for buttons, fields and small cards, `--radius-lg` for panels, photographs and dialogs. Two shadows: `--shadow-1` for a card that reacts to the pointer, `--shadow-2` for a dialog.

## Frame

The header holds the family name, the menu and two tools every page needs: **Zoeken** and **Leesvoorkeuren**. When the menu no longer fits beside the name it moves to a row of its own, so every link stays in view on a tablet and at large reading sizes. Only on a phone does it fold behind **Menu**. The footer holds the line that says who made the site, **Statistieken** when it is not in the menu, and **Beheer**.

Administration uses the same header. It shows **Beheer** with a lock, **Website bekijken**, **Uitleg**, the publication state and **Afmelden**. The section menu sits beside the work on a wide screen and behind **Menu** on a narrow one.

A page starts with `PageHead`: the way back when there is one, the title, and an optional introduction. Sections follow at `--section-gap`. A section heading with a link to "all" uses `.section-title`.

## Components

| Component      | Class or module          | Use                                                                                   |
| -------------- | ------------------------ | ------------------------------------------------------------------------------------- |
| Page heading   | `PageHead`, `.page-head` | Back link, title and introduction of a page                                           |
| Person row     | `PersonRow`, `.person`   | A person anywhere: portrait, name, then role, years and place on one quiet line       |
| Avatar         | `Portrait`, `.avatar`    | Portrait or initials; `.avatar-lg` in the identity bar and on the home page           |
| Row list       | `.rows`                  | People, sources or stories under each other with a hairline between                   |
| Link           | `.link`, `.back`         | A link that stands on its own line; the way back                                      |
| Button         | `.btn`, `.btn.primary`   | An action; the one main action of a view                                              |
| Field          | `.input`, `.query`       | Text field; search field with its button                                              |
| Card           | `.card`                  | A boxed object: branch, comparison, sign-in, dialog                                   |
| Label          | `.eyebrow`               | Small capitals above a heading                                                        |
| Empty state    | `.empty`, `.entry`       | What happened and the next step                                                       |
| Tabs           | `.pf-tabs`, `.ad-tabs`   | One line under the row and one mark under the open tab; full rows of cells on a phone |
| Context column | `.with-rail`             | Main column with related material on the right                                        |
| Header slot    | `InMast`                 | Lets a signed-in screen place its own name and controls in the site header            |

## Paper

People print a person's record, a story or a chart to take to a family gathering or an archive. Every page
therefore has a printed form, and it follows the same rules as the screen.

- **One ink.** `tokens.css` switches the colour tokens to black on white for `@media print` and sets the root
  size in points. Components need no print colours of their own. The reading size chosen in Leesvoorkeuren
  still applies, so someone who reads large also prints large.
- **Letterhead.** The header prints as the name of the website above a hairline. Menus, search, tabs, buttons,
  back links and the footer stay on the screen.
- **No screen affordances.** A link prints as plain text. The arrow at the end of a link or row is left out,
  and so is anything marked `.no-print` or, on a person's pages, `.pf-screen`.
- **Whole units.** A heading stays with what follows it. A row, a figure, a step or a person is never split
  over two sheets.
- **The record, not the widget.** A diagram that pans and zooms prints as a list by generation (`.pf-entry`).
  The fan chart prints in outline with its numbered list below it. A long list prints the page that is open
  and says which page that is. Content that only exists on paper is marked `.pf-print-only`.
- **The guide is a booklet.** Each chapter of the administration guide starts on a new sheet, followed by the
  word list.

Check a change on paper with the print preview of the browser at A4, with and without the larger reading
sizes. Print rules live in the `@media print` block at the end of the stylesheet that owns the component.

## Adding to the system

Compose a new page from `PageHead`, sections and the components above before writing new CSS. When something new is needed, add it to `components.css` with a comment that says when to use it, and add a row to the table. A new size or colour is a new token, with a reason; prefer the nearest existing step.

Check every change at 1280, 390 and 320 pixels, in both themes, at the largest reading size, with a keyboard, and with a long name. The browser tests in `e2e/accessibility.spec.ts` and `e2e/a11y.spec.ts` cover reflow, target size, heading order and contrast.
