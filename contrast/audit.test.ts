/**
 * Tests of the contrast audit. Each one runs it on a copy of the theme and the
 * demo, with one change or one set of options, and checks the exit code and the
 * text that the audit names.
 *
 *   npx -p @marp-team/marp-cli node --test contrast/audit.test.ts
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { appendFile, cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { text } from "node:stream/consumers";
import { describe, it } from "node:test";

interface Change {
  /** Rules to add to the theme. */
  css?: string;
  /** Slide to add at the end of the demo. */
  slide?: string;
  options?: readonly string[];
}

const root = resolve(import.meta.dirname, "..");
const files = [
  "contrast/audit.ts",
  "demo.md",
  "marp-aurora-theme.css",
  "media",
] as const satisfies readonly string[];

const audit = async ({ css = "", slide, options = [] }: Change) => {
  const copy = await mkdtemp(join(tmpdir(), "aurora-audit-"));
  try {
    await Promise.all(
      files.map((file) =>
        cp(join(root, file), join(copy, file), { recursive: true }),
      ),
    );
    await appendFile(join(copy, "marp-aurora-theme.css"), css);
    if (slide != null)
      await appendFile(join(copy, "demo.md"), `\n---\n\n${slide}\n`);
    const child = spawn(process.execPath, ["contrast/audit.ts", ...options], {
      cwd: copy,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const [output, errors, [code]] = await Promise.all([
      text(child.stdout),
      text(child.stderr),
      once(child, "close"),
    ]);
    return `exit ${code}\n${output}${errors}`;
  } finally {
    await rm(copy, { recursive: true, force: true });
  }
};

describe("contrast audit", { concurrency: 4 }, () => {
  it("passes the demo at AAA", async () => {
    const options = ["--level", "aaa"];
    assert.match(await audit({ options }), /^exit 0\n[1-9]/);
  });

  it("passes the demo on 4K slides at half their size", async () => {
    const options = ["--size", "16:9", "--scale", "0.5"];
    assert.match(await audit({ options }), /^exit 0\n[1-9]/);
  });

  it("judges text at its scaled size at AAA", async () => {
    const css = "section:not(.lead, .invert) h2 { color: #707070; }";
    const options = ["--level", "aaa", "--scale", "0.3"];
    assert.match(
      await audit({ css, options }),
      /^exit 1\n[^]*need 7 [^]*"Typography and Links"/,
    );
  });

  it("fails on pale text", async () => {
    const css = "section:not(.lead, .invert) h2 { color: #eeeeee; }";
    assert.match(
      await audit({ css }),
      /^exit 1\n[^]*#eeeeee on [^]*"Typography and Links"/,
    );
  });

  it("fails on faded text", async () => {
    const css = "section h2 { opacity: 0.12; }";
    assert.match(await audit({ css }), /^exit 1\n[^]*"Typography and Links"/);
  });

  it("fails on covered text", async () => {
    const css = `section h2 { position: relative; }
      section h2::after { content: ""; position: absolute; inset: 0; background: #ffffff; }`;
    assert.match(await audit({ css }), /^exit 1\n[^]*"Typography and Links"/);
  });

  it("fails on pale text that letters of another line reach into", async () => {
    const slide =
      '<p style="line-height: 1">Typography, gypsy<br><span style="color: #dddddd">Pale words</span></p>';
    assert.match(await audit({ slide }), /^exit 1\n[^]*"Pale words"/);
  });

  it("fails on the worst part of a text", async () => {
    const slide =
      '<p style="width: 400px; background: linear-gradient(90deg, transparent 50%, #333333 50%) bottom / 100% 50% no-repeat">Readable words that go on to a second line</p>';
    assert.match(await audit({ slide }), /^exit 1\n[^]*"Readable words/);
  });

  it("fails on pale words that the theme adds", async () => {
    const css =
      'section:not(.lead, .invert) h2::after { content: " (new)"; color: #eeeeee; }';
    assert.match(await audit({ css }), /^exit 1\n[^]*"\(new\)"/);
  });

  it("fails on a pale page number", async () => {
    const css = "section:not(.lead, .invert)::after { color: #eeeeee; }";
    assert.match(await audit({ css }), /^exit 1\n[^]*"page number"/);
  });

  it("fails on dark text on a slide type that the demo does not show it on", async () => {
    const css = "section.lead.invert { --color-card-title: #333333; }";
    assert.match(
      await audit({ css }),
      /^exit 1\n[^]*"Layout" \(slide \d+, lead invert\)/,
    );
  });

  it("does not change the type of a slide with a look of its own", async () => {
    const slide = [
      "<!-- _color: '#222222' -->\n\n## Own colour",
      "<!-- _backgroundColor: '#fde68a' -->\n\n## Own background",
      "<!-- _backgroundImage: 'linear-gradient(#fde68a, #fde68a)' -->\n\n## Own picture",
      "<style scoped>section { background: #fde68a; }</style>\n\n## Own style",
      "<style>section.sand { background: #fde68a; }</style>\n\n<!-- _class: sand -->\n\n## Own class",
    ].join("\n\n---\n\n");
    assert.match(await audit({ slide }), /^exit 0\n[1-9]/);
  });

  it("passes a code block in a deck's own colours on an invert slide", async () => {
    const slide = `<style>
      section.mint { --color-code-block: #f0fdf8; --color-code-text: #00140f; }
      </style>\n\n<!-- _class: invert mint -->\n\n\`\`\`js\nconst name = "mint"\n\`\`\``;
    assert.match(await audit({ slide }), /^exit 0\n[1-9]/);
  });

  it("passes raw code in a deck's own colours on a lead slide", async () => {
    const slide = `<style>
      section.mint { --color-code-inline: #f0fdf8; }
      section.mint > code { background: #00140f; }
      </style>\n\n<!-- _class: lead mint -->\n\n<code>\nnpm install\n</code>`;
    assert.match(await audit({ slide }), /^exit 0\n[1-9]/);
  });

  it("fails on grey text on a background picture", async () => {
    const slide =
      "![bg](media/clip.jpg)\n\n<!-- _color: '#555555' -->\n\n## Grey title";
    assert.match(await audit({ slide }), /^exit 1\n[^]*"Grey title"/);
  });

  it("fails on text that runs off its slide", async () => {
    const slide = "- One line of a long list\n".repeat(15) + "- The last line";
    assert.match(
      await audit({ slide }),
      /^exit 1\n[^]*not measured: "The last line"/,
    );
  });

  it("ignores hidden text", async () => {
    const slide =
      '## Title\n\n<p style="visibility: hidden; color: #eeeeee">Hidden</p>';
    assert.match(await audit({ slide }), /^exit 0\n[1-9]/);
  });

  it("measures text at the end of its animation", async () => {
    const css =
      "@keyframes appear { from { opacity: 0; } } h2 { animation: appear 60s; }";
    assert.match(await audit({ css }), /^exit 0\n[1-9]/);
  });

  it("stops on a theme that is not Aurora", async () => {
    assert.match(
      await audit({ options: ["--theme", "missing.css"] }),
      /^exit 2\n--theme must be/,
    );
  });

  it("stops on an unknown size", async () => {
    assert.match(
      await audit({ options: ["--size", "16x9"] }),
      /^exit 2\n--size must be/,
    );
  });

  it("stops on a scale that is not a number", async () => {
    assert.match(
      await audit({ options: ["--scale", "abc"] }),
      /^exit 2\n--scale must be/,
    );
  });

  it("stops on a scale without a limit", async () => {
    assert.match(
      await audit({ options: ["--scale", "Infinity"] }),
      /^exit 2\n--scale must be/,
    );
  });
});
