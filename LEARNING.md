# Our first clock experiment

A date above a large digital clock, with white numbers on a dark background and green seconds. This version changes the appearance with CSS and adds two colons in HTML. The teacher's JavaScript is unchanged.

## Three kinds of file

- **HTML** (`index.html`) says what is on the page: a date, three numbers, and two colons.
- **CSS** (`assets/styles/style.css`) says how it looks: colours, sizes, positions, and spaces.
- **JavaScript** (`assets/scripts/`) reads the time and updates the numbers.

## How to read CSS

```css
#second {
  color: #b5df75;
}
```

`#second` selects the HTML element with `id="second"`. Inside the braces, `color` is the thing we change and `#b5df75` is its new value, a light green. Each instruction ends with a semicolon.

- A dot selects a **class**: `.clock` matches `class="clock"`.
- A hash selects an **ID**: `#second` matches `id="second"`.
- A word selects an **element type**: `body` selects the page body.
- `/* ... */` is a comment for people reading the code. It does not change the page.

## The eight CSS blocks

1. **`body` — the whole page.** `background-color` paints the background; `color` sets the default text colour. `font-family` chooses Arial, or a plain sans-serif font if Arial is unavailable. `line-height: 1.4` makes each text line 1.4 times the font size.
2. **`.site` — positioning.** `min-height: 100vh` makes this container at least as tall as the browser window. `display: flex` turns on Flexbox, a way to arrange elements. In this row layout, `justify-content: center` centres the content horizontally, and `align-items: center` centres it vertically. `padding: 24px` leaves space inside the edges.
3. **`#output` — the data panel.** `display: none` hides the teacher's raw data display. Its HTML and JavaScript still exist. Remove this rule to see the data again.
4. **`.main` — text alignment.** `text-align: center` centres text inside the main area.
5. **`.header` — the date.** Flexbox puts the date parts in a row. `justify-content` centres them, and `flex-wrap: wrap` lets them move onto another line if needed. `gap` adds space between them. `margin-bottom` adds space outside the date, below it. `font-size` sets the text size, and `color` makes it grey.
6. **`.clock` — the time.** `display: grid` turns on a column layout. The five `auto` values make five columns that fit their contents: hours, colon, minutes, colon, seconds. `gap` separates them. `monospace` gives every digit the same width so the clock does not jump sideways as numbers change. `font-size: 80px` makes it large; `line-height: 1` keeps the line as tall as the font size.
7. **`#second` — one small colour change.** This overrides the default white colour for the seconds only.
8. **`@media` — small screens.** The rule inside runs only when the browser is 600 pixels wide or less. It reduces the clock to 44 pixels so it fits a phone too.

`px` means pixels, a unit of size. `vh` means a percentage of the browser window's height: `100vh` is the full height.

## The HTML changes

The existing elements already have names JavaScript can find:

```html
<p id="hour" class="clock__unit"></p>
<span aria-hidden="true">:</span>
<p id="minute" class="clock__unit"></p>
<span aria-hidden="true">:</span>
<p id="second" class="clock__unit"></p>
```

The empty paragraphs get their numbers from JavaScript. The spans contain the colons; `aria-hidden="true"` keeps these decorative separators out of the accessibility tree. The page's `lang="et"` says the date is in Estonian. The `title` sets the browser tab's name.

## What the teacher's JavaScript does

In `assets/scripts/script.js`:

- **`initPage()`** groups the page setup into one function.
- **`document.getElementById("hour")`** finds the HTML element named `hour`. The other lines find the other date and time elements.
- **`const`** gives each found element a name the code can use again.
- **`setDate(time)`** copies the weekday, day, month, and year into the page. `innerText` means the text shown inside an element.
- **`pad(number)`** adds a leading zero when needed: `7` becomes `07`. This helper lives in `utilities.js`.
- **`TIME.now()`** supplies the current date and time. The teacher's `time.js` file provides this helper.
- **`TIME.on("day", ...)`** runs the date update when the day changes.
- **`setClock(time)`** copies the hours, minutes, and seconds into the page.
- **`TIME.on("second", ...)`** runs the clock update when the second changes.
- **The three `style.flex` lines** controlled the original stretching bars. Our clock uses Grid, so those Flexbox sizes no longer affect its layout.
- **`DOMContentLoaded`** waits until the browser has read the HTML before running `initPage()`.

The other CSS files are still linked: `reset.css` removes browser default styling, `fonts.css` loads the teacher's font, `variables.css` names that font, and `typography.css` is currently empty. Our new CSS chooses Arial and monospace instead.

## Easy experiments

Change one value, save the file, and refresh the browser:

- Change `#161616` to `#eeeeee` and the body text colour to `#222222` for a light version. Darken the header and seconds colours too so they remain readable.
- Change the seconds colour to `orange`.
- Change `font-size: 80px` to `100px` for bigger desktop numbers.
- Change `margin-bottom: 24px` to `48px` for more space above the time.

For class: “I kept the existing time logic and changed the appearance with CSS. Flexbox centres the page and arranges the date. Grid lays out the clock. A media query makes the numbers smaller on narrow screens.”

## Preview and save progress

From the `clock` folder:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Open <http://127.0.0.1:8000/>. Stop the server with Control-C when finished. If the preview is already running, just refresh the browser.

To save and upload a later change:

```bash
git diff
git add assets/styles/style.css index.html LEARNING.md
git commit -m "Describe what I changed"
git push
```

`git diff` shows your edits. `git add` chooses the files to include. `git commit` saves a local checkpoint. `git push` uploads those commits to your GitHub repository.
