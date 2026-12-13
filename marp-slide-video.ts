/**
 * Slide videos in the browser: they autoplay on their slide, and a click opens them
 * full-window. marp-engine.ts strips the types and adds this file to each deck as a module
 * script, which runs once the page is parsed.
 *
 * Autoplay (opt-in with `data-autoplay`): the video starts from the top, muted, when its
 * slide becomes the current one, and pauses when the deck moves on. Only in the audience
 * window: the presenter view and its next-slide preview load with ?view=…, and playing
 * there would start the video before the audience sees the slide. Never for a viewer who
 * asks for reduced motion: there a click still opens the full-window player.
 *
 * Full-window player (every slide video): Marpit draws each slide inside a scaled
 * `<svg><foreignObject>`, and browsers do not handle native video controls in there.
 * Safari draws them at the wrong scale and clips them; Chromium only shows them while the
 * pointer is moving. So the theme hides the inline controls, and a click on the video
 * opens a modal <dialog> with a plain <video>, outside the svg, where controls work. It
 * starts where the slide video was, in the clicked window only. On close the slide video
 * jumps to where the full-window one stopped. It plays on only if both were playing and
 * its slide is still the current one: the presenter view can move the deck on meanwhile.
 */

const ACTIVE = "bespoke-marp-active";

const play = async (video: HTMLVideoElement) => {
  try {
    await video.play();
  } catch {
    // The browser blocked it, or a pause cut it short. The viewer can still press play.
  }
};

// Outside bespoke, as in a bare render, no slide is the current one, so every slide counts.
const onCurrentSlide = (video: HTMLVideoElement) => {
  const slide = video.closest(".bespoke-marp-slide");
  return slide == null || slide.classList.contains(ACTIVE);
};

const openPlayer = (slideVideo: HTMLVideoElement) => {
  const wasPlaying = !slideVideo.paused;
  slideVideo.pause();

  const dialog = document.createElement("dialog");
  dialog.className = "marp-video-player";
  const video = document.createElement("video");
  video.src = slideVideo.currentSrc || slideVideo.src;
  video.controls = true;
  video.playsInline = true;
  video.muted = slideVideo.muted;
  video.currentTime = slideVideo.currentTime;
  dialog.append(video);

  const listeners = new AbortController();
  // The deck binds arrow keys and space to slide navigation. While the player is open they
  // belong to the video, so stop them reaching the presentation underneath.
  document.addEventListener("keydown", (event) => event.stopPropagation(), {
    capture: true,
    signal: listeners.signal,
  });
  // The dialog fills the window, so a click on the dialog and not on the video is a click on
  // the backdrop. Esc closes the dialog by itself.
  dialog.addEventListener(
    "click",
    (event) => {
      if (event.target === dialog) dialog.close();
    },
    { signal: listeners.signal },
  );
  dialog.addEventListener(
    "close",
    () => {
      listeners.abort();
      slideVideo.currentTime = video.currentTime;
      if (wasPlaying && !video.paused && onCurrentSlide(slideVideo)) void play(slideVideo);
      dialog.remove();
    },
    { once: true },
  );

  document.body.append(dialog);
  dialog.showModal();
  void play(video);
};

document
  .querySelectorAll<HTMLVideoElement>("foreignObject video")
  .forEach((video) => {
    // The theme reads this attribute and hides the inline controls.
    video.dataset.marpVideoOverlay = "";
    video.removeAttribute("controls");
    video.addEventListener("click", () => openPlayer(video));
  });

const autoplayVideos = (slide: Element) =>
  slide.querySelectorAll<HTMLVideoElement>("video[data-autoplay]");

const startAutoplay = (slide: Element) =>
  autoplayVideos(slide).forEach((video) => {
    video.muted = true;
    video.currentTime = 0;
    void play(video);
  });

const stopAutoplay = (slide: Element) =>
  autoplayVideos(slide).forEach((video) => video.pause());

const autoplayHere =
  !new URLSearchParams(location.search).get("view") &&
  !matchMedia("(prefers-reduced-motion: reduce)").matches;

if (autoplayHere) {
  document.querySelectorAll(`.bespoke-marp-slide.${ACTIVE}`).forEach(startAutoplay);
  // Bespoke moves the active class from slide to slide. A batch can change one slide's
  // class more than once, so each slide compares its first old value with its class now.
  new MutationObserver((records) => {
    const firstOldValues = new Map(
      records.toReversed().map(({ target, oldValue }) => [target, oldValue]),
    );
    firstOldValues.forEach((oldValue, slide) => {
      if (!(slide instanceof Element) || !slide.classList.contains("bespoke-marp-slide")) return;
      const wasActive = oldValue?.split(" ").includes(ACTIVE) ?? false;
      const isActive = slide.classList.contains(ACTIVE);
      if (isActive && !wasActive) startAutoplay(slide);
      if (wasActive && !isActive) stopAutoplay(slide);
    });
  }).observe(document.body, {
    subtree: true,
    attributeFilter: ["class"],
    attributeOldValue: true,
  });
}

export {};
