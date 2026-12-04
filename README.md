# KĀLA Atelier — Half Rupee, 1947

A self-contained luxury watch landing page with a scroll-controlled hero sequence.

## Open the site

Open index.html in a modern browser. Scroll through the opening section to move through all 240 supplied frames. The site uses local image assets and has no build step or external library dependencies.

## Files

- index.html: page structure and content
- styles.css: visual design and responsive layout
- app.js: canvas renderer, frame preloading, scroll progress and mobile navigation
- assets/frames/frames_24fps/: original JPG sequence from the supplied archive

The hero keeps a small window of frames decoded in memory and loads nearby frames ahead of the current scroll position. It blends adjacent frames during scrubbing, sizes the canvas for the current screen, and respects reduced-motion preferences.
