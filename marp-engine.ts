/**
 * Marp engine: adds the slide video script, marp-slide-video.ts, to every deck.
 *
 * marp-cli calls a functional engine with the already-constructed instance, so this needs
 * no import of @marp-team/marp-core (which would not resolve from here anyway). Node runs
 * this file and strips the types of the script, so it needs Node 22.18 or later.
 * stripTypeScriptTypes is experimental. If a later Node changes it and the call fails, the
 * engine says so and leaves the script out, so the deck still renders.
 *
 * The player's styles go in the page, not in the Marpit theme: Marpit scopes every theme
 * rule to the slide section, so no theme rule can match the <dialog> under <body>. They
 * avoid `>` because Marp HTML-escapes it in an injected block of styles.
 */
import { readFile } from "node:fs/promises";
// The default export, not a named import: a named import of a missing export fails as the
// module loads, before any catch can run.
import module from "node:module";

interface Token {
  content: string;
}

interface StateCore {
  inlineMode: boolean;
  tokens: Token[];
  Token: new (type: string, tag: string, nesting: number) => Token;
}

interface MarkdownIt {
  core: {
    ruler: { push: (name: string, rule: (state: StateCore) => void) => void };
  };
}

interface EngineContext {
  marp: { use: (plugin: (md: MarkdownIt) => void) => unknown };
}

const STYLE = `<style>
dialog.marp-video-player {
  box-sizing: border-box;
  inset: 0;
  width: auto;
  height: auto;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 1.5vmin;
  border: 0;
  background: transparent;
  cursor: zoom-out;
}
dialog.marp-video-player[open] {
  display: flex;
  align-items: center;
  justify-content: center;
}
dialog.marp-video-player::backdrop {
  background: rgb(0 0 0 / 92%);
}
dialog.marp-video-player video {
  max-width: 100%;
  max-height: 100%;
  cursor: auto;
  background: #000;
  box-shadow: 0 24px 70px rgb(0 0 0 / 60%);
}
</style>`;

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

const maybeScript = maybeStripTypes(
  await readFile(new URL("./marp-slide-video.ts", import.meta.url), "utf8"),
);

const htmlBlock = (state: StateCore, content: string) => {
  const token = new state.Token("html_block", "", 0);
  token.content = content;
  return token;
};

export default ({ marp }: EngineContext) =>
  marp.use((md) => {
    md.core.ruler.push("marp_slide_video", (state) => {
      // Header and footer directives render inline and run this chain too: inject once per deck.
      if (state.inlineMode || maybeScript == null) return;
      // The script gets a block of its own: Marp escapes `>` in a block that mixes it with
      // other tags, which would break every arrow function.
      state.tokens.push(
        htmlBlock(state, STYLE),
        htmlBlock(state, `<script type="module">\n${maybeScript}</script>`),
      );
    });
  });
