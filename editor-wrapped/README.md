# Editor Wrapped: vertical video template

A 46-second, 720×1280, 30 fps "Wrapped"-style video: a hook shot, six stat cards with a facecam inset, and a CTA card.

## Add your footage
Put your clips in `clips/` with these names (any aspect ratio; they are cropped to fill):

| File | Where it shows | Length used |
|---|---|---|
| `hook.mp4` | Full screen, under the caption | 2.5s |
| `card1.mp4` | Revisions received (pink) | 6.9s |
| `card2.mp4` | "Almost done" (blue) | 6.2s |
| `card3.mp4` | #1 file (black) | 6.6s |
| `card4.mp4` | Confused pair (lime) | 6.4s |
| `card5.mp4` | Hours edited (orange) | 8.2s |
| `card6.mp4` | Editor type (yellow) | 5.6s |
| `card7.mp4` | CTA (purple) | 3.5s |

A missing clip shows a "YOUR FACECAM" placeholder. A clip shorter than its card loops. Use `clipStart` in `scenes.json` to skip into a clip.

## Render
```bash
node render.js                 # -> out/editor-wrapped.mp4
node render.js --still 8.5     # one frame as PNG, for quick checks
```
Needs Node, Playwright (Chromium) and ffmpeg.

## Edit
Everything lives in `scenes.json`: text, numbers (`count` items animate up), colours, shapes, durations and the `at` time (seconds into the card) when each line appears. Set `"audio": "music.mp3"` to bake in a soundtrack.

Font: Inter Display (SIL Open Font License; see `fonts/LICENSE.txt`).
