# Bass Notes Studio

A browser-based bass guitar practice app with an interactive fretboard, note quiz, intervals, scales, modes, and bass-clef sight reading.

## Run locally

From the repository root, run:

```sh
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000 in your browser. Use **Test sound** to enable and check audio.

The app is a static HTML file in `dist/index.html`, with CSS and JavaScript included. It supports 4-, 5-, and 6-string basses and 12- or 24-fret views.

## Live app

https://bass-notes-studio.acutewaterlily128.chatgpt.site

## Mobile layout

The `mobile-friendly` branch adds a touch-sized fretboard for phones. Swipe
horizontally, use Previous / Next, or jump to a fret. Rotate the phone to
switch between portrait and landscape layouts. Playback follows the active
fret when it leaves the visible window.

Tap **Test sound** after opening the app. Check media volume and the silent
switch if you cannot hear it. Mobile browsers require a touch before
starting audio.

Run the navigation and audio-unlock simulation tests with

```sh
node --test tests/mobile.test.cjs
```

These tests use a simulated DOM and audio context. Verify actual sound and
rotation on a phone before merging.
