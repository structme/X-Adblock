# X Ad Blocker

A lightweight Chrome extension (Manifest V3) that hides promoted posts on the x.com timeline.

## Features

- Removes ads from the timeline data before the page renders them
- Falls back to DOM scanning if an ad slips through
- Counts blocked ads and shows the total in the popup, with a reset button
- No external dependencies and no build step

## How it works

**1. Network filter (`inject.js`)**
Runs in the page's `MAIN` world and patches `fetch` and `XMLHttpRequest`. It inspects timeline JSON responses and removes entries marked as promoted (entry ID, client event info, or promoted metadata).

**2. DOM fallback (`content.js`)**
Runs in the isolated world. A `MutationObserver` watches for new elements and hides posts that carry a standalone ad label such as `Ad`, `Promoted`, or `Reklam`.

## Installation

1. Clone or download this repository.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the project folder.
5. Refresh any open x.com tabs.

## Project structure

```
├── manifest.json   # Extension configuration
├── inject.js       # Network-level filter
├── content.js      # DOM fallback and ad counter
├── popup.html      # Popup UI
├── popup.js        # Popup logic
└── icons/          # 16, 48 and 128 px icons
```

## Permissions and privacy

The extension requests the `storage` permission to save the blocked-ad count, and runs only on `x.com` and `twitter.com`. It does not collect data or send it anywhere.

## Limitations

- X can change its data structure or markup at any time, which may break the filters.
- The DOM fallback matches label text, so a post containing a standalone word such as `Ad` could be hidden by mistake.

## Disclaimer

This project is not affiliated with or endorsed by X Corp.
