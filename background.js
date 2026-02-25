// ============================================================
// FAAAAH Extension - Background Service Worker
// Uses named ports to communicate with offscreen document
// ============================================================

let offscreenPort = null;
let offscreenCreating = false;

async function ensureOffscreen() {
  // If we already have a live port, we're good
  if (offscreenPort) return;

  // Prevent double-creation
  if (offscreenCreating) {
    await new Promise((r) => setTimeout(r, 500));
    return;
  }

  offscreenCreating = true;

  try {
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["AUDIO_PLAYBACK"],
      justification: "Playing sounds on email detection",
    });
  } catch (err) {
    if (!err.message || !err.message.includes("single offscreen")) {
      console.error("[FAAAAH] Failed to create offscreen document:", err);
      offscreenCreating = false;
      return;
    }
    // Already exists — that's fine, we just need to wait for it to connect
  }

  // Wait for the offscreen document to connect via port
  // (it connects on load — see offscreen.js)
  let waited = 0;
  while (!offscreenPort && waited < 3000) {
    await new Promise((r) => setTimeout(r, 100));
    waited += 100;
  }

  offscreenCreating = false;

  if (!offscreenPort) {
    console.error("[FAAAAH] Offscreen document did not connect in time");
  }
}

// Listen for the offscreen document to connect via named port
chrome.runtime.onConnect.addListener((port) => {
  if (port.name === "faaaah-audio") {
    console.log("[FAAAAH] Offscreen audio port connected");
    offscreenPort = port;

    port.onDisconnect.addListener(() => {
      console.log("[FAAAAH] Offscreen audio port disconnected");
      offscreenPort = null;
    });
  }
});

// Listen for messages from content script and popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "REJECTION_DETECTED") {
    console.log("[FAAAAH] Rejection detected!", message.snippet);
    playSound("PLAY_FAAAAH");
    incrementCounter("rejections");
    sendResponse({ status: "received" });
  }

  if (message.type === "ACCEPTANCE_DETECTED") {
    console.log("[FAAAAH] ACCEPTANCE detected!", message.snippet);
    playSound("PLAY_VICTORY");
    incrementCounter("acceptances");
    sendResponse({ status: "received" });
  }

  if (message.type === "TEST_SOUND") {
    playSound("PLAY_FAAAAH");
    sendResponse({ status: "playing" });
  }

  if (message.type === "TEST_VICTORY") {
    playSound("PLAY_VICTORY");
    sendResponse({ status: "playing" });
  }

  return true;
});

async function playSound(soundType) {
  const settings = await chrome.storage.local.get({
    enabled: true,
    volume: 0.8,
  });

  if (!settings.enabled) {
    console.log("[FAAAAH] Extension disabled, skipping sound");
    return;
  }

  await ensureOffscreen();

  if (offscreenPort) {
    try {
      offscreenPort.postMessage({
        type: soundType,
        volume: settings.volume,
      });
      console.log(`[FAAAAH] Sent ${soundType} via port`);
    } catch (err) {
      console.error("[FAAAAH] Port message failed:", err.message);
      // Port died, reset and retry once
      offscreenPort = null;
      await ensureOffscreen();
      if (offscreenPort) {
        offscreenPort.postMessage({
          type: soundType,
          volume: settings.volume,
        });
      }
    }
  } else {
    console.error("[FAAAAH] No offscreen port available");
  }
}

async function incrementCounter(key) {
  const data = await chrome.storage.local.get({ [key]: 0 });
  await chrome.storage.local.set({ [key]: data[key] + 1 });
}

// When the extension installs or updates, auto-reload any open Gmail tabs
// so the content script reconnects without manual refresh
chrome.runtime.onInstalled.addListener(async () => {
  const tabs = await chrome.tabs.query({ url: "https://mail.google.com/*" });
  for (const tab of tabs) {
    try {
      chrome.tabs.reload(tab.id);
      console.log(`[FAAAAH] Auto-reloaded Gmail tab ${tab.id}`);
    } catch (e) {
      // Tab might have been closed
    }
  }
});

console.log("[FAAAAH] Background service worker loaded");
