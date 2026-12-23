# Themes and your own colours

MAME Curator comes with six themes. You can also make your own: it is a
small text file that lists colours, and you can share it.

## Choosing a theme

Open **Settings → Interface** and use the menu under **Theme**. The full
Library has the same menu at the top of the page. A theme that comes with
the app changes the page straight away. One of **Your themes** is tried on
first, as an import is.

## Making your own

1. In **Settings → Interface**, press **Save a starter file**. You get
   `my-theme.json`, a copy of the Dark theme.
2. Open it in a plain text editor, such as Notepad, TextEdit or Kate. Not a
   word processor: it adds things the app cannot read.
3. Change the `name`, then any colours you like.
4. Save the file as **UTF-8**. Most editors do this already.
5. Press **Import a theme** and pick the file.
6. The page changes, and a bar at the bottom counts down from 60 seconds.
   Press **Keep this theme** to save it. **Go back**, the Escape key while
   you are in the bar, or doing nothing brings your earlier theme back.
   **More time** starts the 60 seconds again.

The bar is always black on white, so you can read it whatever the theme
looks like. While it is open you can visit other pages to see how they look.

To improve a theme, change the file and import it again. A theme with the
same name replaces the one you had. Change the `name` to keep both.

## Picking a colour

Write each colour as `#` and six characters, such as `#ff0000` for red.
Search the web for "colour picker" to find a tool that shows this code for
any colour. Names such as `red` and short codes such as `#f00` do not work.

## What is in the file

- `format`: always `1`. Leave it as it is.
- `name`: what the app calls your theme, up to 40 characters.
- `base`: `"dark"` or `"light"`. Use the one closest to your theme. It
  decides the scroll bars and a few small details, and it is what you see if
  the theme is ever missing.
- `corner_radius`: how round the corners are, from `0` for square to `24`.
- `colors`: every colour below. Each one has to be there.

Most colours come in pairs. One paints an area, and the one ending in
`-foreground` paints the words on it.

- `background` and `foreground`: the page and its main text.
  `foreground` also draws the outline round whatever you have selected with
  the keyboard.
- `card` and `card-foreground`: boxes on the page, such as each game.
- `popover` and `popover-foreground`: menus, lists that open, and the small
  messages that pop up.
- `primary` and `primary-foreground`: main buttons, switches that are on
  and progress bars.
- `secondary` and `secondary-foreground`: quieter buttons.
- `muted` and `muted-foreground`: quiet areas and less important words,
  such as hints. `muted-foreground` is also used on the page, on cards and
  in menus.
- `accent` and `accent-foreground`: a button under the pointer, and the
  highlighted line in a menu.
- `destructive` and `destructive-foreground`: buttons that delete
  something. `destructive` is also the colour of error messages.
- `border`: thin lines between and around things.
- `input`: the edges of boxes you type in, and switches that are off.
- `ring`: the edge of the box you are typing in.

## What the warnings mean

The app measures how much each text colour stands out from what is behind
it. 1 means you cannot see it at all, and 21 is black on white. Aim for 4.5
or more.

- **"muted-foreground on card: 2.1, aim for 4.5"** means those words will be
  hard to read. You can still keep the theme. To fix it, make one of the two
  colours lighter or darker.
- **"the text would be nearly invisible"** means the main text is under 3.
  The app does not import that theme, because you might not be able to read
  the page well enough to change it back.

If a file cannot be used, the app says what is wrong with it, and nothing
changes.

## Sharing, saving and deleting

- **To share a theme,** send somebody the file. It holds only colours, so it
  cannot run anything on their computer.
- **To use somebody else's theme,** import their file.
- **Backups and snapshots** include your themes. Restoring a backup adds its
  themes to yours, and replaces any with the same name. Restoring a snapshot
  brings back the themes you had then, so later ones go.
- **To delete a theme,** use the **Delete** button beside it in
  **Settings → Interface**. You can have up to 50.

## An example

This is the starter file. Copy it if you prefer to start from here.

```json
{
  "format": 1,
  "name": "My theme",
  "base": "dark",
  "corner_radius": 8,
  "colors": {
    "background": "#07070c",
    "foreground": "#f1f1f5",
    "card": "#111117",
    "card-foreground": "#f1f1f5",
    "popover": "#111117",
    "popover-foreground": "#f1f1f5",
    "primary": "#09d895",
    "primary-foreground": "#07070c",
    "secondary": "#26262c",
    "secondary-foreground": "#f1f1f5",
    "muted": "#1f1f24",
    "muted-foreground": "#9e9ea5",
    "accent": "#26262c",
    "accent-foreground": "#f1f1f5",
    "destructive": "#f9423d",
    "destructive-foreground": "#07070c",
    "border": "#26262c",
    "input": "#26262c",
    "ring": "#09d895"
  }
}
```
