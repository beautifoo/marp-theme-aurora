# aurora

**Aurora** is a customizable theme for [Marp](https://marp.app/), designed to create visually appealing presentations.

## Features

- **Customizable Colors and Fonts**: Built with Gaia-compatible variables for easy customization.
- **Code Blocks**: Styled for readability with a stripe: the highlight color, or black on `lead` slides.
- **Tables and Blockquotes**: Clean and professional formatting.
- **Slide Variants**: A dawn-sky `lead` and a night-sky `invert` for emphasis.
- **Accessible Contrast**: WCAG AAA contrast at the default size. See [Accessibility](#accessibility).
- **Images and Emoji**: Images are centered on a line of their own, and emoji stay inline at text size.
- **Card Grid**: A list of `###` titles becomes a grid of cards, at most 3 to a row. See [Card Grid](#card-grid).
- **Slide Videos**: With Marp CLI, a video can autoplay on its slide, and a click opens it full-window.
- **Pagination**: Displays current and total slide numbers.

## Demo

Check out the [demo.md](demo.md) file for an example presentation using the Aurora theme.

## Usage

1. Install the [Marp for VS Code](https://marketplace.visualstudio.com/items?itemName=marp-team.marp-vscode) extension.

2. Add the `marp-aurora-theme.css` theme to your Marp configuration:

    ```json
    {
        "markdown.marp.themes": [
            "https://raw.githubusercontent.com/beautifoo/marp-theme-aurora/refs/heads/main/marp-aurora-theme.css"
        ]
    }
    ```

3. Create a Markdown file with the following front matter:

    ```yaml
    ---
    marp: true
    theme: aurora
    paginate: true
    ---
    ```

4. Write your slides in Markdown and preview them in VS Code.

## Card Grid

A list whose items each start with an `###` heading becomes a grid of cards, at most 3 to a row. The heading is the
card's title, small, bold and grey (white on `lead` slides). The rest of the card has one text size.

```markdown
- ### Layout

  Three cards to a row, then they wrap

- ### Link

  Read [the docs](https://example.com)
```

## Marp CLI

[Marp CLI](https://github.com/marp-team/marp-cli) reads the `.marprc.yml` in the folder you run it from. The one
here registers the theme and allows local files, so from this folder:

```sh
npx @marp-team/marp-cli demo.md        # demo.html
npx @marp-team/marp-cli --pdf demo.md  # demo.pdf
```

From another folder, pass it with `--config-file path/to/.marprc.yml`.

## Slide Videos

The `.marprc.yml` also loads `marp-engine.ts`, which adds `marp-slide-video.ts` and its styles,
`marp-slide-video.css`, to each deck. The engine needs Node 22.18 or later. Node prints one `ExperimentalWarning` about
`stripTypeScriptTypes` per run, which is harmless. The script handles videos on slides:

```html
<video data-autoplay src="./clip.mp4" poster="./clip.png" width="854"></video>
```

- **Size**: A video is centered and shows at its file's size, but never wider than the slide. Under a one-line
  heading, a 16:9 video fits at a width of 854 or less, or 720 or less with a one-line caption below it. Set the size
  with `width`: the theme sets `height: auto`, so a `height` attribute has no effect.
- **Autoplay** (opt-in with `data-autoplay`, which needs `html: true` in the config): The video plays muted from the
  start when its slide comes up, and pauses when the deck moves on. Only in the audience window, not in the presenter
  view, and not for viewers who ask for reduced motion. They can still click the video to open the full-window player.
- **Full-window player**: In the audience window, a click on any slide video opens it full-window with working
  controls, at the same position, and it starts to play. Esc or a click on the backdrop closes it, and the slide video
  moves to where the full-window one stopped.
- **No inline controls**: Native video controls do not work well inside Marp's scaled slides, so the script removes
  them. Without the engine, a video shows native controls only if it has the `controls` attribute.

When you give Marp this whole folder, with `-I .` or `--server .`, it warns that it cannot register
`marp-slide-video.css` as a theme. The file is not a theme, and the decks are right.

The tests of the player need Google Chrome:

```sh
npx -p @marp-team/marp-cli node --test marp-slide-video.test.ts
```

## Accessibility

- **Contrast**: At the default 1280×720 size, the theme's text meets WCAG AAA contrast (success criterion 1.4.6).
  On the 4K presets, shown on a 1080p screen, it meets AA. The contrast audit below measures these levels on the demo.
- **Lead slides**: Above the thin horizon line at the bottom edge, the sky keeps white text at 4.5:1 or more. That is
  AAA for large text, and the theme's text sizes are large: 33px body text, 24.75px card text, 19.8px bold card titles,
  and 19px bold header, footer and page number. Text that you add below 24px, or below 18.66px if bold, is only sure to
  meet AA. An example is `<small>` in a header or footer.
- **Emphasis**: A mark is a highlighter box, and a strong word in a heading is extra bold. So neither stands apart from
  the text around it by color alone (success criterion 1.4.1).
- **Custom colors**: The skies and accents are mixed from `--color-primary`, `--color-secondary` and `--color-tint`.
  The levels above apply to the default palette, so run the audit again after you change it. A deck can set its own
  palette on `:root` in a `<style>` block, but the audit does not measure it. A plain `section` rule has no effect.
- **Motion**: In the HTML presenter, the horizon glow on a lead slide rises over 5 seconds when the slide opens. While
  it rises the glow is dimmer, and the audit gives the same results at the start and halfway. PDF, PNG and PPTX exports
  show the risen sky, and so do viewers who ask for reduced motion. For those viewers, slide videos also do not
  autoplay. See [Slide Videos](#slide-videos).

### Contrast audit

`contrast/audit.ts` renders `demo.md` and takes two pictures of each slide, with and without its text. Then it measures
each text run against the pixels behind it. It does this once for each slide type: light, lead, invert, and lead with
invert. A slide keeps its type if it has a color or background directive, a background picture, a scoped style or a
class of its own.

The demo shows every slide type and layout case the theme styles, so keep that when you change it. The audit needs Node
22.18 or later and Google Chrome.

The audit exits with 1 if a text fails or runs off its slide, and with 2 if it cannot do what you ask. To audit a
changed copy of the theme, add `--theme <css>`. The audit does not measure a theme that is not a copy of Aurora. The
comment at the top of the file names the limits of the audit. Its tests also cover code in the colors of a deck's own
slide type, so run them too after you change the theme.

```sh
npx -p @marp-team/marp-cli node contrast/audit.ts                           # AA, 1280×720
npx -p @marp-team/marp-cli node contrast/audit.ts --level aaa               # AAA, 1280×720
npx -p @marp-team/marp-cli node contrast/audit.ts --size 16:9 --scale 0.5   # AA, 4K deck on a 1080p screen
npx -p @marp-team/marp-cli node --test contrast/audit.test.ts               # tests of the audit itself
```

## Extensions

To enhance your Markdown editing experience, install the following extensions:

- [Markdown Emoji](https://marketplace.visualstudio.com/items?itemName=bierner.markdown-emoji)
- [markdownlint](https://marketplace.visualstudio.com/items?itemName=davidanson.vscode-markdownlint)

## License

This project is licensed under the [MIT License](./LICENSE).
