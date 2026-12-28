/**
 * WCAG contrast audit for the Aurora theme.
 *
 * Renders demo.md with Marp, lists every text in it, and takes two pictures of
 * each slide: with its text, and without it. Each line of text is measured
 * against the pixels behind it, so gradients, stripes and chips count. The audit
 * takes the text colour from the picture and from CSS, and the lower ratio
 * counts, so faded and covered text fails. A line's ratio is taken at its 1st
 * percentile worst pixel. The page number and other words that CSS adds are
 * measured; quote marks and bullets are decoration and are not. Text that runs
 * off its slide is listed as not measured, and fails. The demo carries every
 * slide type and layout case the theme styles, so keep it that way when you
 * change it.
 *
 * The audit measures the whole deck once as each slide type. A slide keeps its
 * type if it has a colour or background directive, a background picture, a scoped
 * style or a class of its own.
 *
 * The audit does not notice when text lies on other text, or when only a part of
 * a line is covered or faded. It does not measure formulas, or words in form
 * fields and pictures. It judges text that Marp shrinks to fit at its CSS size.
 *
 *   npx -p @marp-team/marp-cli node contrast/audit.ts [options]
 *
 * Options:
 *   --theme <css>    copy of the Aurora theme to audit (default:
 *                    marp-aurora-theme.css)
 *   --size 16:9|4:3  render at the theme's size preset (the 4K slides)
 *   --scale <n>      judge text at n times its size, e.g. 0.5 for a 4K deck on a
 *                    1080p screen, where less text counts as large
 *   --level aa|aaa   list the runs failing this level and exit with 1 if there
 *                    are any (default: aa)
 *
 * Exits with 1 if a text fails or is not measured, and with 2 if the audit
 * cannot do what you ask.
 *
 * Needs Node 22.18 or later, and Chrome; set CHROME_PATH if it is not at the
 * macOS default.
 */
import { spawnSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

type Level = "aa" | "aaa";
type Rgb = [number, number, number];
type Rect = [number, number, number, number];

interface TextRun {
  slide: number;
  type: string;
  text: string;
  path: string;
  color: string;
  size: number;
  weight: number;
  rects: Rect[];
}

interface Measure {
  ratio: number | null;
  /** The colour of the text and the colour behind it. */
  colors: string;
}

const isLevel = (value: string): value is Level =>
  value === "aa" || value === "aaa";

// WCAG large text is 18pt (24px), or 14pt (18.66px) bold.
const isLarge = (size: number, weight: number) =>
  size >= 24 || (size >= 18.66 && weight >= 700);

const requiredRatio = (level: Level, large: boolean) =>
  level === "aa" ? (large ? 3 : 4.5) : large ? 4.5 : 7;

// Exit code 1 means unreadable text, so a failure of the audit exits with 2.
process.on("uncaughtException", ({ message }) => {
  console.error(message);
  process.exit(2);
});

const root = resolve(import.meta.dirname, "..");
const { values: options } = parseArgs({
  options: {
    theme: { type: "string", default: join(root, "marp-aurora-theme.css") },
    size: { type: "string" },
    scale: { type: "string", default: "1" },
    level: { type: "string", default: "aa" },
  },
});
const { level } = options;
if (!isLevel(level))
  throw new Error(`--level must be aa or aaa, not "${level}"`);
const scale = Number(options.scale);
if (!Number.isFinite(scale) || scale <= 0)
  throw new Error(
    `--scale must be a finite number above 0, not "${options.scale}"`,
  );

// npx -p puts marp on the PATH; puppeteer-core is one of its dependencies.
const marp = spawnSync("sh", ["-c", "command -v marp"], {
  encoding: "utf8",
}).stdout.trim();
if (!marp)
  throw new Error(
    "marp not found: run with npx -p @marp-team/marp-cli node contrast/audit.ts",
  );
const puppeteer = createRequire(realpathSync(marp))("puppeteer-core");

// The size presets live in the theme. Marp uses the last size that a deck names.
const sizeDirective =
  options.size == null ? "" : `\n\n<!-- size: ${options.size} -->\n`;
const marpResult = spawnSync(
  marp,
  [
    "--no-config-file",
    "--html",
    "--allow-local-files",
    "--theme-set",
    resolve(options.theme),
    "--template",
    "bare",
    "-o",
    "-",
  ],
  {
    cwd: root,
    encoding: "utf8",
    input: readFileSync(join(root, "demo.md"), "utf8") + sizeDirective,
    maxBuffer: Infinity,
  },
);
if (marpResult.status !== 0) throw new Error(marpResult.stderr);

const auditDeck = async (
  browser,
  type: string,
): Promise<(TextRun & Measure)[]> => {
  const page = await browser.newPage();
  // The deck's relative paths start at its folder.
  await page.goto(pathToFileURL(join(root, "/")).href);
  await page.setContent(marpResult.stdout, { waitUntil: "networkidle0" });
  // Marp skips a theme or a size that it cannot use, without an error.
  const used = await page.$eval("section", ({ dataset }) => ({ ...dataset }));
  if (used.theme !== "aurora")
    throw new Error(
      `--theme must be a copy of Aurora, not "${options.theme}", and demo.md must use it`,
    );
  if (options.size != null && used.size !== options.size)
    throw new Error(`--size must be 16:9 or 4:3, not "${options.size}"`);
  // The demo shows most kinds of text on some slide types only. A slide with a
  // look of its own is measured as its own type, and is empty for the others.
  await page.$$eval(
    "svg[data-marpit-svg]",
    (slides: Element[], type: string) =>
      slides.forEach((slide) => {
        const section = slide.querySelector("section");
        if (section == null) return;
        const { classList, dataset } = section;
        const names = ["lead", "invert"];
        const hasOwnLook =
          [...classList].some((name) => !names.includes(name)) ||
          Object.keys(dataset).some((name) =>
            /^(color|background|marpitScope|marpitAdvancedBackground)/.test(
              name,
            ),
          );
        if (!hasOwnLook)
          names.forEach((name) => classList.toggle(name, type.includes(name)));
        else if (
          names.some((name) => classList.contains(name) !== type.includes(name))
        )
          slide.replaceChildren();
      }),
    type,
  );
  const slides = await page.$$("svg[data-marpit-svg]");
  const { width, height } = await page.$eval(
    "svg[data-marpit-svg]",
    ({ viewBox: { baseVal } }) => ({
      width: baseVal.width,
      height: baseVal.height,
    }),
  );
  await page.setViewport({ width, height });
  // Without the overflow, a picture of any slide but the first is black. Motion
  // is measured at its end, and a shadow or an underline is not a background.
  await page.addStyleTag({
    content: `html, body { overflow: visible !important; }
      *, ::before, ::after {
        animation-delay: 0s !important; animation-duration: 0s !important;
        transition: none !important; text-shadow: none !important;
        text-decoration: none !important; }`,
  });
  await page.evaluate(() => document.fonts.ready);

  // Chrome's list of the texts in the layout also has the words that CSS adds.
  const client = await page.createCDPSession();
  const {
    documents: [{ nodes, layout, textBoxes }],
    strings,
  } = await client.send("DOMSnapshot.captureSnapshot", {
    computedStyles: [
      "font-size",
      "font-weight",
      "visibility",
      "-webkit-text-fill-color",
    ],
  });
  // Chrome gives -1 for a string that is not there.
  const stringAt = (index: number): string =>
    index < 0 ? "" : strings.at(index);
  const ancestors = (node: number): number[] =>
    node < 0 ? [] : [...ancestors(nodes.parentIndex.at(node)), node];
  const attributeOf = (node: number, name: string): string => {
    // Each name is followed by its value.
    const attributes: string[] = nodes.attributes.at(node).map(stringAt);
    const place = attributes.indexOf(name);
    return place < 0 ? "" : (attributes.at(place + 1) ?? "");
  };
  const nameOf = (node: number) =>
    [
      stringAt(nodes.nodeName.at(node)).toLowerCase(),
      ...attributeOf(node, "class").split(/\s+/).filter(Boolean),
    ].join(".");
  const found: TextRun[] = layout.nodeIndex.flatMap(
    (node: number, index: number) => {
      const text = stringAt(layout.text.at(index));
      const [size, weight, visibility, color] = layout.styles
        .at(index)
        .map(stringAt);
      // The first five are the document, html, body, svg and foreignObject.
      const [, , , svg, , section, ...elements] = ancestors(node);
      const path = [section, ...elements].map(nameOf).join(">");
      if (
        !text.trim() ||
        visibility !== "visible" ||
        // Without a letter or a digit it is decoration, like a quote mark.
        (path.includes("::") && !/[\p{L}\p{N}]/u.test(text)) ||
        // Marp hides the description of a background picture.
        attributeOf(section, "data-marpit-advanced-background") === "background"
      )
        return [];
      const [, slideTop] = layout.bounds.at(layout.nodeIndex.indexOf(svg));
      const rects: Rect[] = textBoxes.bounds
        .filter(([, , width, height]: Rect, box: number) => {
          const start = textBoxes.start.at(box);
          const part = text.slice(start, start + textBoxes.length.at(box));
          return (
            textBoxes.layoutIndex.at(box) === index &&
            part.trim() &&
            width > 1 &&
            height > 1
          );
        })
        .map(([left, top, width, height]: Rect) => [
          left,
          top - slideTop,
          left + width,
          top - slideTop + height,
        ]);
      // Nobody sees a text without a size, such as a zero-width space.
      if (!rects.length) return [];
      return [
        {
          slide: Math.round(slideTop / height),
          type,
          text: /^section[^>]*>::after/.test(path)
            ? "page number"
            : text.trim().replaceAll(/\s+/g, " ").slice(0, 40),
          // Marp wraps a code block in elements of its own.
          path: path.replaceAll(/>#text$|marp-auto-scaling>.*slot>/g, ""),
          color,
          size: parseFloat(size),
          weight: Number(weight),
          rects,
        },
      ];
    },
  );

  const takePictures = (): Promise<string[]> =>
    Array.fromAsync(slides.keys(), (slide: number) =>
      page.screenshot({
        clip: { x: 0, y: slide * height, width, height },
        encoding: "base64",
      }),
    );
  const shown = await takePictures();
  await page.addStyleTag({
    content: `*, ::before, ::after { -webkit-text-fill-color: transparent !important; }`,
  });
  const hidden = await takePictures();

  const measured = await Array.fromAsync(slides.keys(), (slide: number) =>
    page.evaluate(
      async (pngs: string[], slideRuns: TextRun[]) => {
        const contextOf = (width: number, height: number) => {
          const context = new OffscreenCanvas(width, height).getContext("2d");
          if (context == null) throw new Error("no 2D canvas context");
          return context;
        };
        const [shown, hidden] = await Promise.all(
          pngs.map(async (png) => {
            const bitmap = await createImageBitmap(
              await (await fetch(`data:image/png;base64,${png}`)).blob(),
            );
            const { width, height } = bitmap;
            const context = contextOf(width, height);
            context.drawImage(bitmap, 0, 0);
            return context.getImageData(0, 0, width, height);
          }),
        );
        const { width, height } = shown;
        const colorAt = ({ data }: ImageData, offset: number): Rgb => {
          const [red, green, blue] = data.subarray(offset, offset + 3);
          return [red, green, blue];
        };
        const pixel = contextOf(1, 1);
        // Chrome paints the CSS colour on one pixel. A see-through one is not solid.
        const solidColors = (color: string): Rgb[] => {
          pixel.clearRect(0, 0, 1, 1);
          pixel.fillStyle = "transparent"; // Chrome ignores a value it cannot read.
          pixel.fillStyle = color;
          pixel.fillRect(0, 0, 1, 1);
          const painted = pixel.getImageData(0, 0, 1, 1);
          return painted.data.at(3) === 255 ? [colorAt(painted, 0)] : [];
        };
        const toHex = (rgb: Rgb) =>
          `#${rgb.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
        const linear = (channel: number) => {
          const value = channel / 255;
          return value <= 0.04045
            ? value / 12.92
            : ((value + 0.055) / 1.055) ** 2.4;
        };
        const luminance = ([red, green, blue]: Rgb) =>
          0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
        const contrast = (one: number, other: number) =>
          (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05);

        const unmeasured: Measure = { ratio: null, colors: "" };
        const lowest = (measures: Measure[]) =>
          measures.toSorted((a, b) => (a.ratio ?? 0) - (b.ratio ?? 0)).at(0) ??
          unmeasured;

        const measureLine = (
          [left, top, right, bottom]: Rect,
          color: string,
        ) => {
          if (left < 0 || top < 0 || right > width || bottom > height)
            return unmeasured;
          // Hot loops over every pixel of the line: plain loops on purpose.
          const pixels: [number, number][] = [];
          // The pixel that changes most is inside a letter, so it has its colour.
          let letter = { change: 0, offset: 0 };
          for (let y = Math.ceil(top); y < Math.floor(bottom); y++)
            for (let x = Math.ceil(left); x < Math.floor(right); x++) {
              const offset = (y * width + x) * 4;
              const background = luminance(colorAt(hidden, offset));
              const change = contrast(
                luminance(colorAt(shown, offset)),
                background,
              );
              if (change > letter.change) letter = { change, offset };
              pixels.push([background, offset]);
            }
          const measureColor = (rgb: Rgb): Measure => {
            const text = luminance(rgb);
            const samples = pixels
              .map(([background, offset]): [number, number] => [
                contrast(text, background),
                offset,
              ])
              .sort(([a], [b]) => a - b);
            const worst = samples.at(Math.floor(samples.length * 0.01));
            if (worst == null) return unmeasured;
            const [ratio, offset] = worst;
            return {
              ratio,
              colors: `${toHex(rgb)} on ${toHex(colorAt(hidden, offset))}`,
            };
          };
          // That letter can be of another text, such as the tail of a y in the line
          // above, so the CSS colour counts too.
          return lowest(
            [colorAt(shown, letter.offset), ...solidColors(color)].map(
              measureColor,
            ),
          );
        };
        return slideRuns.map((run) => ({
          ...run,
          ...lowest(run.rects.map((rect) => measureLine(rect, run.color))),
        }));
      },
      [shown.at(slide), hidden.at(slide)],
      found.filter((run) => run.slide === slide),
    ),
  );
  await page.close();
  return measured.flat();
};

const browser = await puppeteer.launch({
  executablePath:
    process.env.CHROME_PATH ??
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const runs = await (async () => {
  try {
    const types = ["light", "lead", "invert", "lead invert"];
    // One after the other: side by side, readable code blocks fail.
    const decks = await Array.fromAsync(types, (type) =>
      auditDeck(browser, type),
    );
    return decks.flat();
  } finally {
    await browser.close();
    // Chrome starts its updater after some 20 seconds. The updater keeps these
    // open, and Node would wait for it.
    browser.process().stdio.forEach((stream) => stream?.destroy());
  }
})();

const judged = runs.map((run) => {
  const scaledSize = run.size * scale;
  const large = isLarge(scaledSize, run.weight);
  const ratio = run.ratio ?? 0;
  return {
    ...run,
    scaledSize,
    large,
    aa: ratio >= requiredRatio("aa", large),
    aaa: ratio >= requiredRatio("aaa", large),
  };
});
const unmeasured = judged.filter((run) => run.ratio == null);
const measured = judged.filter((run) => run.ratio != null);
const failing = measured.filter((run) => !run[level]);

console.log(
  `${measured.length} text runs, ${measured.filter((run) => !run.aa).length} fail AA, ${
    measured.filter((run) => !run.aaa).length
  } fail AAA`,
);
unmeasured.forEach((run) =>
  console.log(
    `not measured: "${run.text}" (slide ${run.slide + 1}, ${run.type}), runs off its slide`,
  ),
);

failing
  .toSorted((a, b) => (a.ratio ?? 0) - (b.ratio ?? 0))
  .forEach((run) =>
    console.log(
      `${(run.ratio ?? 0).toFixed(2)} need ${requiredRatio(level, run.large)} ${run.path}|${run.colors} ${+run.scaledSize.toFixed(1)}px/${run.weight} "${run.text}" (slide ${run.slide + 1}, ${run.type})`,
    ),
  );

process.exitCode = failing.length || unmeasured.length ? 1 : 0;
