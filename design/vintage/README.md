# The Night Shift, four visits to the old web

These are studies for Julio Avolio’s homepage. They share the original fire, skulls, frog, die, star trail and project previews. Open the **Vintage web** page of [the Pen document](../portfolio.pen) or use the links below. The [scrolling homepage](../previews/star-atlas.html) builds on D.

## Research

I used [Anthropic’s frontend-design skill](https://www.skills.sh/anthropics/skills/frontend-design) to start with things a visitor would remember about Julio. These sites suggested what to do with them.

| Site | Detail worth keeping | What it became |
| --- | --- | --- |
| [Kallos’s RPG page](https://www.oocities.org/area51/vault/3376/) | A story about playing a thief, white serif type, yellow links and purple wallpaper. | A personal introduction inside a fantasy landscape, with the brightest ink reserved for the links. |
| [Kathy’s home page](https://www.oocities.org/soho/lofts/4113/) | The author puts a portrait between two little graphics and uses a close-up of her own eye. | Julio’s photo, a hidden wizard hat and the intern at his desk tell one story. |
| [Cadê, preserved by Museu Capixaba do Computador](https://museucapixaba.com.br/hoje/site-buscador-de-internet-cade-de-1995/) | Tiny pictures accompany the link text in a compact directory. | The work, games and Rio signs are recognizable at a glance. |
| [Lissa Explains It All](https://www.lissaexplains.com/) and [the 88×31 archive](https://hellnet.work/8831/) | Each button can carry its own miniature design. | A tiny winged envelope and individually drawn planets. |
| [Space Jam, 1996](https://www.spacejam.com/1996/) and [Cameron’s World](https://www.cameronsworld.net/) | Islands of bright imagery surround a clear centre. | A star field with objects from Julio’s tabletop and computer around the edges. |
| [Adenekan Wonderful](https://adenekan.me/) | The site places the time in the owner’s city right beside the introduction. | A real timepiece set to Rio in the Rio destination. |

## Four ways into orbit

[Space Jam’s homepage](https://www.spacejam.com/1996/) is the main reference. Its best idea is that the illustrations **are** the navigation. A generic toolbar would leave too little room for Julio’s own objects. Each link gets its own silhouette and the text stays in HTML. Orbiting a die around a CRT tells a story before the visitor reads the introduction.

Black sky #030310, starlight #fffce9, yellow #ffe330, violet #701fde, pink #ff55c2 and cyan #64efff. Changa One italic for compact illustrated links, VT323 for the story. Keep the name and objects on the central axis, and set longer copy flush left. Leave the stars still when the pointer crosses them. Motion belongs to the existing flame, frog, trail and focused object.

    A · Planet Julio              B · Meet Julio
      work  dice  Rio                 flaming name
    me    flaming name   book      work   dice   Rio
      Git  frog  mail  in          portrait + story   frog
                                      contacts

    C · Frog World                D · Star atlas
         flaming name                flaming name
      work        dice           work    photo + story   Git
    me     wizard     book       dice                    mail
      Rio          Git           Rio         frog        in
         mail  in

- [A · Planet Julio](../previews/vintage-a.html) puts the name in the middle of a ring of destinations, closest to the source.
- [B · Meet Julio](../previews/vintage-b.html) brackets the full introduction with two short arcs of links.
- [C · Frog World](../previews/vintage-c.html) puts the intern in charge of the map. Click him for a roll.
- [D · Star atlas](../previews/vintage-d.html) uses two illustrated margins to frame a centred reading column.

## Earlier landscape studies

### [Dungeon Club](../previews/castle.html)

A tabletop fan page with a centred crest, a framed reading area and left-aligned prose. The castle stays in the margins. Georgia sets the story and VT323 sets the controls. Night #0c0819, amethyst #5b2b83, pewter #91849f, parchment #fff0cc and torch #ffd26b.

    spires   skull   flaming name   skull   spires
             [ work    games    city ]
             [ photo    story    frog ]
             [ mail                   ]

### [Rio at Dusk](../previews/rio.html)

A note mailed from Rio, with the bay stretching to the edges of the screen. The note reads left to right, with a portrait slipped into the corner. Georgia for the note and VT323 for the signs. Ink #382030, paper #ffedc5, sunset #ff806f, bay #285187 and dusk #171334.

    sky           flaming name          sky
                work   games   city
    hillside   [ letter + photo ]  frog   cable car
    ~~~~~~~~~~~~~~~ Guanabara Bay ~~~~~~~~~~~~~~~

## Customise a destination

Edit the links in [render.mjs](render.mjs), then set their desktop and phone positions in [orbit.css](orbit.css). A single link owns its text, cursor and graphic. The [route script](orbit.js) handles the buttons, local time and keyboard return. Changa One is by Eduardo Tunni and ships under the [SIL Open Font License](changa-one-OFL.txt).

The [pixel drawings](paint.mjs) use a fixed seed so a change to one scene leaves the other pictures alone. Run `node design/vintage/paint.mjs` from the project root to redraw the PNGs after editing the drawing code. Skip that command when replacing an illustration by hand.

Run `node design/vintage/render.mjs` to refresh the six standalone previews. The [Night Shift snapshot](../previews/night-shift.html) supplies the original layout and animations. Reload the browser frames in Pen to see the changes. The default site build stays separate.
