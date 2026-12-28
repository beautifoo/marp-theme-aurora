/**
 * Tests of the slide video player. They render a small deck with Marp and the engine, and
 * use it in Chrome as a viewer does. A video with autoplay is on slide 2, one without is on
 * slide 4. The header checks that the engine adds the player only once.
 *
 *   npx -p @marp-team/marp-cli node --test marp-slide-video.test.ts
 *
 * Set CHROME_PATH if Chrome is not at the macOS default.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { pathToFileURL } from "node:url";

interface View {
  slide?: number;
  view?: string;
  reducedMotion?: boolean;
  deck?: string;
}

const root = import.meta.dirname;
const deck = `---
theme: aurora
header: Header
---

## Before

---

<video data-autoplay controls src="media/clip.mp4"></video>

---

## After

---

<video src="media/clip.mp4"></video>
`;
const AUTOPLAY = "foreignObject video";
const PLAIN = "foreignObject video:not([data-autoplay])";
const PLAYER = "dialog[open] video";

// npx -p puts marp on the PATH; puppeteer-core is one of its dependencies.
const marp = spawnSync("sh", ["-c", "command -v marp"], {
  encoding: "utf8",
}).stdout.trim();
if (!marp)
  throw new Error(
    "marp not found: run with npx -p @marp-team/marp-cli node --test marp-slide-video.test.ts",
  );
const puppeteer = createRequire(realpathSync(marp))("puppeteer-core");

describe("slide video player", () => {
  let browser;
  let copy = "";

  const render = (output: string, ...options: string[]) => {
    const { status, stderr } = spawnSync(
      marp,
      ["deck.md", "-o", output, ...options],
      { cwd: copy, encoding: "utf8", input: "" },
    );
    if (status !== 0) throw new Error(stderr);
  };

  before(async () => {
    copy = await mkdtemp(join(tmpdir(), "aurora-video-"));
    await cp(join(root, "media"), join(copy, "media"), { recursive: true });
    await writeFile(join(copy, "deck.md"), deck);
    render("deck.html", "--config-file", join(root, ".marprc.yml"));
    render(
      "strict.html",
      "--no-config-file",
      "--engine",
      join(root, "marp-engine.ts"),
    );
    browser = await puppeteer.launch({
      executablePath:
        process.env.CHROME_PATH ??
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    });
  });

  after(async () => {
    await browser?.close();
    await rm(copy, { recursive: true, force: true });
  });

  const open = async ({
    slide = 2,
    view = "",
    reducedMotion = false,
    deck = "deck.html",
  }: View = {}) => {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 720 });
    if (reducedMotion)
      await page.emulateMediaFeatures([
        { name: "prefers-reduced-motion", value: "reduce" },
      ]);
    const url = pathToFileURL(join(copy, deck));
    url.search = view && `view=${view}`;
    url.hash = `${slide}`;
    await page.goto(url.href);
    return page;
  };
  const isPaused = (page, video = AUTOPLAY) =>
    page.$eval(video, ({ paused }) => paused);
  const waitForPlaying = (page, video = AUTOPLAY) =>
    page.waitForFunction(
      (selector) => {
        const { paused, readyState } = document.querySelector(selector) ?? {};
        return paused === false && readyState > 2;
      },
      { timeout: 3000 },
      video,
    );
  const openPlayer = async (page, video = AUTOPLAY) => {
    await page.click(video);
    return page.waitForSelector(PLAYER, { timeout: 3000 });
  };
  const closePlayer = async (page) => {
    await page.keyboard.press("Escape");
    await waitForClosed(page);
  };
  const waitForClosed = (page) =>
    page.waitForFunction(() => document.querySelector("dialog") == null, {
      timeout: 3000,
    });
  const slideNumber = (page) => page.evaluate(() => location.hash);

  it("plays when its slide comes up", async () => {
    const page = await open({ slide: 1 });
    await page.keyboard.press("ArrowRight");
    assert.ok(await waitForPlaying(page));
  });

  it("plays from the start when its slide comes up", async () => {
    const page = await open({ slide: 1 });
    await page.$eval(AUTOPLAY, (video) => {
      video.currentTime = 1.5;
    });
    await page.keyboard.press("ArrowRight");
    assert.ok(
      (await page.$eval(AUTOPLAY, ({ currentTime }) => currentTime)) < 1.5,
    );
  });

  it("does not play a video without `data-autoplay`", async () => {
    const page = await open({ slide: 4 });
    assert.equal(await isPaused(page, PLAIN), true);
  });

  it("pauses when the deck moves on", async () => {
    const page = await open();
    await waitForPlaying(page);
    await page.keyboard.press("ArrowRight");
    assert.equal(await isPaused(page), true);
  });

  it("does not play for a viewer who asks for reduced motion", async () => {
    const page = await open({ reducedMotion: true });
    assert.equal(await isPaused(page), true);
  });

  it("does not play in the presenter view", async () => {
    const page = await open({ view: "presenter" });
    assert.equal(await isPaused(page), true);
  });

  it("does not play in the presenter's preview of the next slide", async () => {
    const page = await open({ view: "next" });
    assert.equal(await isPaused(page), true);
  });

  it("has no native controls on the slide", async () => {
    const page = await open();
    assert.equal(await page.$eval(AUTOPLAY, ({ controls }) => controls), false);
  });

  it("shows a zoom-in cursor on the slide", async () => {
    const page = await open();
    assert.equal(
      await page.$eval(AUTOPLAY, (video) => getComputedStyle(video).cursor),
      "zoom-in",
    );
  });

  it("gives way to a cursor rule that Marpit does not scope", async () => {
    const page = await open();
    await page.addStyleTag({ content: "section video { cursor: help; }" });
    assert.equal(
      await page.$eval(AUTOPLAY, (video) => getComputedStyle(video).cursor),
      "help",
    );
  });

  it("hides the mouse pointer on the slide when the mouse rests", async () => {
    const page = await open();
    await page.hover(AUTOPLAY);
    await page.waitForSelector(".bespoke-marp-inactive", { timeout: 5000 });
    assert.equal(
      await page.$eval(AUTOPLAY, (video) => getComputedStyle(video).cursor),
      "none",
    );
  });

  it("opens over the full window on a click", async () => {
    const page = await open();
    await openPlayer(page);
    assert.deepEqual(
      await page.$eval("dialog", (dialog) => {
        const { x, y, width, height } = dialog.getBoundingClientRect();
        return { x, y, width, height };
      }),
      { x: 0, y: 0, width: 1280, height: 720 },
    );
  });

  it("opens a video without `data-autoplay` too", async () => {
    const page = await open({ slide: 4 });
    assert.ok(await openPlayer(page, PLAIN));
  });

  it("darkens the deck behind it", async () => {
    const page = await open();
    await openPlayer(page);
    assert.equal(
      await page.$eval(
        "dialog",
        (dialog) => getComputedStyle(dialog, "::backdrop").backgroundColor,
      ),
      "rgba(0, 0, 0, 0.92)",
    );
  });

  it("shrinks the video to fit a small window", async () => {
    const page = await open();
    await openPlayer(page);
    await waitForPlaying(page, PLAYER);
    await page.setViewport({ width: 400, height: 200 });
    assert.ok(
      await page.$eval("dialog video", (video) => {
        const { left, top, right, bottom } = video.getBoundingClientRect();
        return left >= 0 && top >= 0 && right <= 400 && bottom <= 200;
      }),
    );
  });

  it("has native controls in the full window", async () => {
    const page = await open();
    const video = await openPlayer(page);
    assert.equal(await video.evaluate(({ controls }) => controls), true);
  });

  it("opens without `html: true` in the config", async () => {
    const page = await open({ deck: "strict.html" });
    assert.ok(await openPlayer(page));
  });

  it("keeps the arrow keys from the deck while it is open", async () => {
    const page = await open();
    await openPlayer(page);
    await page.keyboard.press("ArrowRight");
    assert.equal(await slideNumber(page), "#2");
  });

  it("gives the arrow keys back to the deck after Esc", async () => {
    const page = await open();
    await openPlayer(page);
    await closePlayer(page);
    await page.keyboard.press("ArrowRight");
    assert.equal(await slideNumber(page), "#3");
  });

  it("closes on a click beside the video", async () => {
    const page = await open();
    await openPlayer(page);
    await page.mouse.click(5, 5);
    assert.ok(await waitForClosed(page));
  });

  it("stays open on a click on its video", async () => {
    const page = await open();
    await openPlayer(page);
    await page.click(PLAYER);
    assert.ok(await page.$(PLAYER));
  });

  it("starts where the slide video was", async () => {
    const page = await open({ reducedMotion: true });
    await page.$eval(AUTOPLAY, (video) => {
      video.currentTime = 1;
    });
    const video = await openPlayer(page);
    assert.ok((await video.evaluate(({ currentTime }) => currentTime)) >= 1);
  });

  it("lets the slide video play on after it closes", async () => {
    const page = await open();
    await waitForPlaying(page);
    await openPlayer(page);
    await waitForPlaying(page, PLAYER);
    await closePlayer(page);
    assert.equal(await isPaused(page), false);
  });

  it("leaves the slide video paused if it was paused before", async () => {
    const page = await open({ reducedMotion: true });
    await openPlayer(page);
    await waitForPlaying(page, PLAYER);
    await closePlayer(page);
    assert.equal(await isPaused(page), true);
  });

  it("leaves the slide video paused if the viewer paused the player", async () => {
    const page = await open();
    await waitForPlaying(page);
    const video = await openPlayer(page);
    await waitForPlaying(page, PLAYER);
    await video.evaluate((player) => player.pause());
    await closePlayer(page);
    assert.equal(await isPaused(page), true);
  });

  it("moves the slide video to where the player stopped", async () => {
    const page = await open({ reducedMotion: true });
    const video = await openPlayer(page);
    await video.evaluate((player) => {
      player.pause();
      player.currentTime = 1;
    });
    await closePlayer(page);
    assert.equal(
      await page.$eval(AUTOPLAY, ({ currentTime }) => currentTime),
      1,
    );
  });

  it("does not play on behind another slide", async () => {
    const page = await open();
    await waitForPlaying(page);
    await openPlayer(page);
    await waitForPlaying(page, PLAYER);
    await page.evaluate(() => {
      location.hash = "#3";
    });
    await page.waitForSelector(
      ".bespoke-marp-active:not(:has(foreignObject video))",
    );
    await closePlayer(page);
    assert.equal(await isPaused(page), true);
  });
});
