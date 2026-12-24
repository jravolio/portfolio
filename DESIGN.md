# Star atlas

A homepage from 1998: one bordered column over tiled wallpaper, with a moving part for
every section. The [homepage and interaction notes](design/README.md#star-atlas) document
the approved scrolling page and side-by-side introduction. [The stylesheet](src/style.css)
defines the current layout. Pen and the standalone page use the same illustrations.

## Hierarchy

Keep the flaming name above the portrait, chat and frog. Centre the three illustrated
contact links. Give each employer a short introduction and an expandable work log.
Follow the experience list with the radio, X messages and three personal links. The
ticker sits under the name. The frog parade and the construction tape close the main
column. The buttons, Frog Ring, visitor counter and wallpaper swatches fill the footer.
Its last line links to this repository.

Use Jersey 10 for headings, the chat and illustrated labels. The Experience heading is
68px on desktop. Use VT323 at 24px with a 1.22 line height for the main copy. Body text is
`#e3dfee` over the `#05040f` column. Paper `#fff3dc` carries headings, lilac `#ceb9ff`
carries inline links and gold `#ffe330` marks illustrated destinations and role titles.
Keep the column within 960px, border included. At 800px and below, stack the frog below
the bio.

## Interaction

Start the lettering one character at a time. Keep sprite animation stepped. The system
motion setting freezes loops while preserving links, messages, the d20 and monitor hints.
The speaker toggles mechanical clicks and saves the choice locally. X cards stay still
on hover. The ticker, waving headings, buttons and tape are decoration, so none of them
holds the only copy of a fact. Never pad the visitor count. Keep career
details and navigation available without the canvas.

## Metal side

The other half of the site, reached with the hammer. It answers the homepage’s pixels with
black liquid metal, blood red light and a trap beat. One idea carries it: the mouth is the
drum machine. New work here should change what the mouth does or how it sounds, and leave
sections, cards and menus on the homepage.

Light the skin with a few hard-edged lamps so most of the frame stays black. Red belongs
to the light and to the 808. Chrome, ice, gold and blood each mean one sound, on the teeth
and in the legend, so never use them for decoration. Keep the rows engraved with sixteen
characters each.

Use Archivo Italic at 17px, 14px on short windows. The words sit in the lower corners, or
under the chin on portrait phones, and never over the teeth. The jaw opens on the 808 and
settles while a pointer or the keyboard is on the teeth, so they hold still to be hit.

Below the mouth the scroll tells one story in one piece of metal: teeth, helix, rope, pool,
record, glass, page. Each thing has to cause the next, so never cut or fade to something new.
Everything sits on black. The liquid glows while it is hot and cools to black and chrome.
The pool stays black and is drawn by its waves. Keep the needle gold only because that tooth
is the clap. On the glass just the edge of each piece keeps the colour of its metal, so the
beat can still be read. The broken page stays scrambled until the pieces line up. The last
screen gives it back: the page grows to its own size and the real one takes over, and nothing
may move, blur or change colour when it does. The words leave as soon as the scroll starts, and
only the repair button comes along.

<details>
<summary>Archived Nocturne design for the retired valley</summary>

## Concept

**A night drawing on toned paper.** The scene is rendered as ink and chalk on blue-grey
stock: black ink for outlines and shadow hatching, pale chalk for moonlit faces, and two
spot colours, candle amber for lit windows and blood red for cloth. It is called Nocturne.
Three other treatments (ink on white, illuminated manuscript, watercolour) were prototyped
and dropped.

## Colour

| Token | Value | Use |
|---|---|---|
| `--ground` | `#0d1220` | page background behind the canvas |
| `--fg` | `#ece6d4` | text, primary button fill |
| `--muted` | `#b4b7c6` | meta text, labels |
| `--accent` | `#f3b755` | entry kind, lead figure, current contents item, hero row labels, step numbers, focus ring |
| `--sheet` | `11 14 23` | the night curtain behind the text (0.94 alpha), the hero wash (0.78), the wash behind the opened contents list (0.9), and the halo on contents labels |
| `--card-paper` / `--card-ink` / `--card-accent` | `#e9e1c9` / `#17130f` / `#8a1c1c` | tarot cards and the full-record dialog |

The scene's palette lives in `src/scene/ink.ts`, one colour per material class.

## Type

- **Grenze** (400, 500, 600, italic): everything factual. Body is 19px on a 1.5 line.
- **Grenze Gotisch** (500): the owner's name, card names, numerals, figures, relic names.

Never set a company name, role or navigation label in Grenze Gotisch.

A sheet uses four sizes: 16px meta, 19px body, 44px heading, and figures (44px lead, 24px
support).

## Layout

- The canvas is fixed and full-screen. Content is pinned over it, one stop per screen.
- Each job stop is a **sheet**: bare text at the left with no box, on a night curtain (a
  hatched, full-height wash that fades out to the right) and closed by a hand-inked margin
  rule from 1024px up. The scene's subject is framed to its right by the camera. Below
  768px the curtain sits under the sheet only, fading out above it. A sheet has three
  bands separated by a hand-inked rule and 24px:
  1. Identity: kind and years in accent, company, role with dates and terms.
  2. Evidence: one-paragraph summary, then one lead figure and up to two supporting ones
     (or numbered steps).
  3. Meta: tools, then the single filled button and an optional link.
- Spacing is multiples of 4px: 8 inside a group, 16 between items, 24 between bands.
- The contents list is fixed at the right from 1152px up, drawn as ink ticks grouped by
  section with the current stop's name beside its tick. Hover or focus opens every name,
  year and section label. Below 1152px each sheet shows its position ("Before, 2 of 3") in
  its header.
- Rules and ticks are drawn wobbly (`--ink-rule`, `--ink-margin`, `--ink-tick` in
  `globals.css`), never as straight borders. Their 6px boxes are stroke geometry, not
  spacing, so they sit outside the 4px grid.
- Radius is 2px on buttons. Cards have rounded corners because cards do.

## Motion

- The scene carries the motion: the camera, the bats, the mill wheel, mist, and line boil
  (outlines redrawn about six times a second).
- A stop's sheet fades in as it reaches the top of the screen and holds for most of a
  screen of scrolling before it fades out.
- Interface motion is ease-out and short. The full-record dialog opens in 260ms and closes
  in 140ms. The contents list opens its labels in 200ms.
- With reduced motion on, the scene freezes on a still frame and interface transforms are
  removed.

## Bans

No gradient text, no glass blur, no identical card grids, no skill bars, no all-caps
eyebrow labels, no middle-dot separators, no arrows appended to links, no em dashes in copy.

</details>
