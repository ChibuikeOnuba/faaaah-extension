// ============================================================
// FAAAAH Extension - Popup Script
// Controls settings, test buttons for both sounds, dual counters
// ============================================================

const enabledToggle = document.getElementById("enabled");
const volumeSlider = document.getElementById("volume");
const volumeDisplay = document.getElementById("volumeDisplay");
const testRejectBtn = document.getElementById("testRejectBtn");
const testVictoryBtn = document.getElementById("testVictoryBtn");
const rejectionCount = document.getElementById("rejectionCount");
const acceptanceCount = document.getElementById("acceptanceCount");

// Load saved settings
chrome.storage.local.get(
  { enabled: true, volume: 0.8, rejections: 0, acceptances: 0 },
  (settings) => {
    enabledToggle.checked = settings.enabled;
    volumeSlider.value = Math.round(settings.volume * 100);
    volumeDisplay.textContent = `${Math.round(settings.volume * 100)}%`;
    rejectionCount.textContent = settings.rejections;
    acceptanceCount.textContent = settings.acceptances;
  }
);

// Save enabled state
enabledToggle.addEventListener("change", () => {
  chrome.storage.local.set({ enabled: enabledToggle.checked });
});

// Save volume
volumeSlider.addEventListener("input", () => {
  const vol = volumeSlider.value;
  volumeDisplay.textContent = `${vol}%`;
  chrome.storage.local.set({ volume: vol / 100 });
});

// Test rejection sound
testRejectBtn.addEventListener("click", () => {
  testRejectBtn.classList.add("playing");
  testRejectBtn.textContent = "FAAAAAAAH!";
  chrome.runtime.sendMessage({ type: "TEST_SOUND" });

  setTimeout(() => {
    testRejectBtn.classList.remove("playing");
    testRejectBtn.textContent = "TEST FAAAAH";
  }, 2000);
});

// Test victory sound
testVictoryBtn.addEventListener("click", () => {
  testVictoryBtn.classList.add("playing");
  testVictoryBtn.textContent = "YOU GOT IT!";
  chrome.runtime.sendMessage({ type: "TEST_VICTORY" });

  setTimeout(() => {
    testVictoryBtn.classList.remove("playing");
    testVictoryBtn.textContent = "TEST VICTORY";
  }, 2500);
});

// Reset counters
const resetBtn = document.getElementById("resetBtn");
resetBtn.addEventListener("click", () => {
  chrome.storage.local.set({ rejections: 0, acceptances: 0 });
  rejectionCount.textContent = "0";
  acceptanceCount.textContent = "0";
  resetBtn.textContent = "Reset!";
  setTimeout(() => { resetBtn.textContent = "Reset counters"; }, 1000);
});

// Live counter updates
chrome.storage.onChanged.addListener((changes) => {
  if (changes.rejections) {
    rejectionCount.textContent = changes.rejections.newValue;
  }
  if (changes.acceptances) {
    acceptanceCount.textContent = changes.acceptances.newValue;
  }
});
