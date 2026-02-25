# FAAAAH — Rejection Email Sound Extension

> **Your Gmail inbox now has a soundtrack.**
> A dramatic *"FAAAAH"* on rejections. A triumphant fanfare on acceptances. Confetti included.

---

## What It Does

FAAAAH is a Chrome extension that monitors your Gmail inbox and automatically detects rejection and acceptance emails using pattern matching. When it finds one:

**Rejection detected:**
- Plays a deep, dramatic "FAAAAH" sound (or your custom MP3)
- Full-screen red flash with screen shake
- Giant "FAAAAH" text slams onto screen
- Red indicator on the email row

**Acceptance detected:**
- Plays a triumphant rising fanfare (or your custom MP3)
- Full-screen green glow
- "YOU GOT IT!" text with confetti burst (80 particles, 12 colors)
- Green indicator on the email row

Works from the inbox view — no need to open each email. Also scans when you open an email for deeper detection.

---

## Installation

### Step 1 — Download

Click the green **Code** button at the top of this repo, then **Download ZIP**.

Unzip the folder anywhere on your computer.

### Step 2 — Open Chrome Extensions

Open Google Chrome and go to:

```
chrome://extensions
```

### Step 3 — Enable Developer Mode

In the **top-right corner**, toggle **Developer mode** ON.

### Step 4 — Load the Extension

Click **Load unpacked** (top-left).

Navigate to the unzipped `faaaah-extension` folder and select it.

The extension should now appear in your list with the red **F** icon.

### Step 5 — Pin It (Recommended)

Click the **puzzle piece icon** in Chrome's toolbar (top-right), find **FAAAAH**, and click the **pin icon**.

### Step 6 — Open Gmail

Go to [mail.google.com](https://mail.google.com). The extension activates automatically.

### Step 7 — Test It

Click the red **F** icon in your toolbar. Hit **TEST FAAAAH** or **TEST VICTORY** to preview both sounds.

---

## Custom Sounds

Want your own audio instead of the built-in synth? Drop MP3 files into the `sounds/` folder:

```
sounds/rejection.mp3    ← plays on rejection emails
sounds/victory.mp3      ← plays on acceptance emails
```

Then reload the extension on `chrome://extensions`. If the files aren't found, the built-in synthesized sounds play as fallback.

---

## How Detection Works

The extension scans email subjects and snippets against **50+ regex patterns** across multiple categories:

**Rejection patterns** — "we've decided to move forward with another candidate", "unfortunately we are unable to offer", "position has been filled", "not the right fit", etc.

**Acceptance patterns** — "we're pleased to offer you", "congratulations", "welcome to the team", "offer letter attached", "we'd like to schedule you for the next round", etc.

**Subject-line patterns** — Short, high-signal keywords like "unfortunately", "rejection", "congratulations", "job offer" that trigger from inbox view without needing the full email body.

Each pattern is scored by confidence. Direct matches score higher than soft signals. If both rejection and acceptance patterns match, the higher score wins.

---

## Popup Controls

| Control | What it does |
|---------|-------------|
| **Enabled** toggle | Turn detection on/off without uninstalling |
| **Volume** slider | 0% to 100% |
| **TEST FAAAAH** | Preview the rejection sound |
| **TEST VICTORY** | Preview the acceptance sound |
| **Rejection counter** | Total rejections detected |
| **Acceptance counter** | Total acceptances detected |
| **Reset counters** | Set both counters back to 0 |

---

## Custom Icon

Replace the files in the `icons/` folder with your own PNGs:

```
icons/icon16.png     ← 16x16 px (toolbar)
icons/icon48.png     ← 48x48 px (extensions page)
icons/icon128.png    ← 128x128 px (Chrome Web Store)
```

Keep the same filenames. Reload the extension after replacing.

---

## FAQ

**Does Gmail need to be on screen?**
No. It just needs to be open in a tab somewhere. The extension scans in the background and plays sounds even if you're on another tab.

**Does it work with Outlook / Yahoo / other email?**
Currently Gmail only (`mail.google.com`). The detection logic is provider-agnostic — only the DOM selectors are Gmail-specific.

**Will it trigger on the same email twice?**
No. Each email is tracked by a unique ID (sender + subject + snippet). It persists across extension reloads so you won't get re-triggered on old emails.

**What if I reload the extension?**
Any open Gmail tabs auto-refresh so the content script reconnects. No manual refresh needed.

---

## File Structure

```
faaaah-extension/
├── manifest.json        # Extension config (Manifest V3)
├── background.js        # Service worker — routes messages, manages offscreen
├── content.js           # Gmail content script — detection + visual effects
├── offscreen.html       # Audio playback document
├── offscreen.js         # Sound synthesis + MP3 playback
├── popup.html           # Extension popup UI
├── popup.js             # Popup logic and settings
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── sounds/              # Drop your custom MP3s here
    ├── rejection.mp3    # (optional)
    └── victory.mp3      # (optional)
```

---

## Privacy

This extension:

- Runs **entirely locally** — no data leaves your browser
- Only reads Gmail page content for pattern matching
- Stores settings and counters in Chrome's local storage
- **No analytics, no tracking, no external connections**

---

## Tech Stack

- Chrome Manifest V3
- Web Audio API (synthesized sounds)
- MutationObserver + periodic scanning
- Named port messaging (background ↔ offscreen)

---

## License

MIT

---

### Built by Claude Cowork. Engineered By [Frames](https://chibuikeonuba.github.io/)

*Stay strong out there. Every FAAAAH is one step closer to the right opportunity.*
