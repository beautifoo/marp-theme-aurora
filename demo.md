---
marp: true
theme: aurora
paginate: true
---

# Aurora Theme Demo

This presentation tests the customizable **Aurora Marp theme**.

---

## Typography and Links

This slide demonstrates:

- List formatting
  - Nested item
    - Deeply nested item
- **Bold**, *Italic*, and ~~Strikethrough~~
- Emoji like 🚀 at the size of the text
- Link to [somewhere](https://lorenzopieri.dev)

---

## Table

| ID    | [Description](https://example.com)  | <mark>Status</mark> |
|-------|-------------------------------------|---------------------|
| # 101 | Login button unresponsive on mobile | Open                |
| # 102 | Incorrect total in shopping cart    | In Progress         |
| # 103 | Profile picture upload fails        | Resolved            |
| # 104 | 404 error on FAQ page               | Won't Fix           |
| # 105 | Search results not paginated        | In Review           |

---

## Code

Inline code: `CONSTANT`

Block code:

```js
"use strict"
// Greet someone, without the spaces
const spaces = /\s+/g
function greet(name, times = 2) {
  return `Hi ${name.replace(spaces, "")}! `.repeat(times)
}
```

```css
#app .card:hover { color: crimson; padding: 0.5em; }
```

---

## Blockquote

> Design is not just what it looks like and feels like. Design is how it works.
> — Steve Jobs
>
> > A quote inside a quote stays on the same grey.
>
> | Looks | Works |
> |-------|-------|
> | Nice  | Well  |

---

## Card Grid

- ### Layout

  Three cards to a row, then they wrap

- ### Link

  Read [the docs](https://example.com)

- ### Code

  Set `--color-tint` to recolour

- ### Mark

  A <mark>highlighted</mark> word

- ### Strong

  One **bold** claim

---

## Picture

![A dawn over dark hills](media/dawn.svg)

---

## Video

<video data-autoplay src="media/clip.mp4" poster="media/clip.jpg"></video>

---

<!-- _header: Header
_footer: Footer -->

## Header & Footer

This slide shows the header and the footer in action.

---

<!-- _class: lead -->

## Lead Slide

This slide uses the `lead` style with a vibrant background and white highlights.

> Make a bold first impression <mark>about something significant</mark>.
>
> > Then keep it short.

- One idea per slide
- Big text, few words

---

<!-- _class: lead
_header: Header with a `chip`
_footer: Footer with a `chip` -->

## Code on a Lead Slide

```md
# Release notes
> Short and clear
- Read [the docs](https://example.com)
```

```handlebars
<style>a { color: crimson; }</style>
<p>{{name}} &amp; friends</p>
```

```java
final boolean done = true;
```

---

<!-- _class: lead -->

## Cards on a Lead Slide

- ### Link

  Read [the docs](https://example.com)

- ### Mark and code

  A <mark>highlighted</mark> `chip`

- ### Strong

  One **bold** claim

---

<!-- _class: invert -->

## Invert Slide

This slide uses the `invert` style with a dark background and bright highlights.

| Highlight in [links](https://example.com) | Highlight in <mark>marks</mark> |
|-------------------------------------------|---------------------------------|
| Also applies to block borders             | And to the top stripe           |

> It brings contrast and clarity — <mark>perfect for emphasis</mark>.

---

<!-- _class: invert -->

## Code on an Invert Slide

```js
"use strict"
// Greet someone, without the spaces
const spaces = /\s+/g
function greet(name, times = 2) {
  return `Hi ${name.replace(spaces, "")}! `.repeat(times)
}
```

```css
#app .card:hover { color: crimson; padding: 0.5em; }
```

---

<!-- _class: invert -->

## Cards on an Invert Slide

- ### Link

  Read [the docs](https://example.com)

- ### Mark and code

  A <mark>highlighted</mark> `chip`

- ### Strong

  One **bold** claim

---

<!-- _class: lead invert -->

## Lead and Invert Together

Both classes at once: code chips like `this` and code blocks stay white.

```js
const classes = ["lead", "invert"] // both at once
```

---

<!-- _class: lead -->

## Table on a **Lead** Slide

| <mark>Marked</mark> | Plain |
|---------------------|-------|
| One                 | Two   |

---

## A **Strong** Word and a <mark>**Mark**</mark>

A <mark>mark with [a link](https://example.com) and **strong**</mark> word

```diff
+ added line
- removed line
```
