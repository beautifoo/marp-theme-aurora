/**
 * Marp engine: adds the slide video player to every deck. The player is the script
 * marp-slide-video.ts with its styles, marp-slide-video.css.
 *
 * marp-cli calls a functional engine with the already-constructed instance, so this needs
 * no import of @marp-team/marp-core (which would not resolve from here anyway). Node runs
 * this file and strips the types of the script, so it needs Node 22.18 or later.
 * stripTypeScriptTypes is experimental. If a later Node changes it and the call fails, the
 * engine says so and leaves the player out, so the deck still renders.
 */
import { readFile } from "node:fs/promises";
// The default export, not a named import: a named import of a missing export fails as the
// module loads, before any catch can run.
import module from "node:module";

interface StateCore {
  inlineMode: boolean;
  tokens: unknown[];
  Token: new (type: string, tag: string, nesting: number) => unknown;
}

interface MarkdownIt {
  core: {
    ruler: { push: (name: string, rule: (state: StateCore) => void) => void };
  };
  renderer: { rules: Record<string, () => string> };
}

interface EngineContext {
  marp: { use: (plugin: (md: MarkdownIt) => void) => unknown };
}

const maybeStripTypes = (source: string) => {
  try {
    return module.stripTypeScriptTypes(source);
  } catch (error) {
    console.warn(
      `Slide videos are off: Node could not strip the types of marp-slide-video.ts (${error}).`,
    );
    return null;
  }
};

const readSibling = (name: string) =>
  readFile(new URL(name, import.meta.url), "utf8");

const style = await readSibling("marp-slide-video.css");
const maybeScript = maybeStripTypes(await readSibling("marp-slide-video.ts"));

export default ({ marp }: EngineContext) =>
  marp.use((md) => {
    // A token type of its own, because Marp filters and escapes the HTML of an html_block.
    md.renderer.rules.marp_slide_video = () =>
      `<style>\n${style}</style>\n<script type="module">\n${maybeScript}</script>`;
    md.core.ruler.push("marp_slide_video", (state) => {
      // Header and footer directives render inline and run this chain too: inject once per deck.
      if (state.inlineMode || maybeScript == null) return;
      state.tokens.push(new state.Token("marp_slide_video", "", 0));
    });
  });
