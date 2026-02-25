// ============================================================
// FAAAAH Extension - Offscreen Audio Player
// Plays custom MP3s from sounds/ folder if present,
// falls back to synthesized sounds if not.
//
// TO USE YOUR OWN SOUNDS:
//   1. Put your rejection sound at:  sounds/rejection.mp3
//   2. Put your acceptance sound at: sounds/victory.mp3
//   3. Reload the extension
//   If the MP3 files aren't found, the built-in synth sounds play.
// ============================================================

// Connect to the background via a named port
const port = chrome.runtime.connect({ name: "faaaah-audio" });

port.onMessage.addListener((message) => {
  if (message.type === "PLAY_FAAAAH") {
    playWithMp3Fallback("sounds/rejection.mp3", () => synthFaaaah(message.volume || 0.8), message.volume || 0.8);
  }
  if (message.type === "PLAY_VICTORY") {
    playWithMp3Fallback("sounds/victory.mp3", () => synthVictory(message.volume || 0.8), message.volume || 0.8);
  }
});

console.log("[FAAAAH] Offscreen audio player connected via port");

// ================================================================
// MP3 PLAYER: Try to play an MP3 file, fall back to synth if missing
// ================================================================
function playWithMp3Fallback(mp3Path, synthFallback, volume) {
  const url = chrome.runtime.getURL(mp3Path);
  const audio = new Audio(url);
  audio.volume = volume;

  audio.addEventListener("canplaythrough", () => {
    audio.play();
    console.log(`[FAAAAH] Playing MP3: ${mp3Path}`);
  }, { once: true });

  audio.addEventListener("error", () => {
    console.log(`[FAAAAH] No MP3 found at ${mp3Path}, using synth sound`);
    synthFallback();
  }, { once: true });

  // Kick off loading
  audio.load();
}

// ================================================================
// SYNTH REJECTION: Deep dramatic descending "FAAAAH"
// ================================================================
function synthFaaaah(volume) {
  const ctx = new AudioContext();
  const duration = 2.0;
  const now = ctx.currentTime;

  const osc1 = ctx.createOscillator();
  const gain1 = ctx.createGain();
  osc1.type = "sawtooth";
  osc1.frequency.setValueAtTime(220, now);
  osc1.frequency.exponentialRampToValueAtTime(130, now + 0.3);
  osc1.frequency.exponentialRampToValueAtTime(110, now + 1.5);
  osc1.frequency.exponentialRampToValueAtTime(90, now + 2.0);
  gain1.gain.setValueAtTime(0, now);
  gain1.gain.linearRampToValueAtTime(volume * 0.5, now + 0.05);
  gain1.gain.setValueAtTime(volume * 0.5, now + 0.3);
  gain1.gain.linearRampToValueAtTime(volume * 0.4, now + 1.0);
  gain1.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc1.connect(gain1);

  const osc2 = ctx.createOscillator();
  const gain2 = ctx.createGain();
  osc2.type = "sine";
  osc2.frequency.setValueAtTime(110, now);
  osc2.frequency.exponentialRampToValueAtTime(65, now + 0.4);
  osc2.frequency.exponentialRampToValueAtTime(55, now + 2.0);
  gain2.gain.setValueAtTime(0, now);
  gain2.gain.linearRampToValueAtTime(volume * 0.6, now + 0.05);
  gain2.gain.linearRampToValueAtTime(volume * 0.4, now + 0.8);
  gain2.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc2.connect(gain2);

  const osc3 = ctx.createOscillator();
  const gain3 = ctx.createGain();
  osc3.type = "triangle";
  osc3.frequency.setValueAtTime(440, now);
  osc3.frequency.exponentialRampToValueAtTime(260, now + 0.3);
  osc3.frequency.exponentialRampToValueAtTime(220, now + 1.5);
  gain3.gain.setValueAtTime(0, now);
  gain3.gain.linearRampToValueAtTime(volume * 0.2, now + 0.08);
  gain3.gain.linearRampToValueAtTime(volume * 0.15, now + 0.5);
  gain3.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc3.connect(gain3);

  const bufferSize = ctx.sampleRate * 0.15;
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    noiseData[i] = (Math.random() * 2 - 1) * 0.8;
  }
  const noiseSource = ctx.createBufferSource();
  noiseSource.buffer = noiseBuffer;
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(volume * 0.7, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = "highpass";
  noiseFilter.frequency.value = 3000;
  noiseSource.connect(noiseFilter);
  noiseFilter.connect(noiseGain);

  const convolver = ctx.createConvolver();
  const reverbLength = ctx.sampleRate * 1.5;
  const reverbBuffer = ctx.createBuffer(2, reverbLength, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = reverbBuffer.getChannelData(ch);
    for (let i = 0; i < reverbLength; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / reverbLength, 2.5);
    }
  }
  convolver.buffer = reverbBuffer;

  const masterGain = ctx.createGain();
  masterGain.gain.value = 1.0;
  const dryGain = ctx.createGain();
  dryGain.gain.value = 0.7;
  const wetGain = ctx.createGain();
  wetGain.gain.value = 0.4;

  gain1.connect(dryGain);
  gain2.connect(dryGain);
  gain3.connect(dryGain);
  noiseGain.connect(dryGain);
  dryGain.connect(masterGain);

  gain1.connect(convolver);
  gain2.connect(convolver);
  gain3.connect(convolver);
  convolver.connect(wetGain);
  wetGain.connect(masterGain);
  masterGain.connect(ctx.destination);

  osc1.start(now);
  osc2.start(now);
  osc3.start(now);
  noiseSource.start(now);
  osc1.stop(now + duration);
  osc2.stop(now + duration);
  osc3.stop(now + duration);

  setTimeout(() => ctx.close(), (duration + 1) * 1000);
  console.log("[FAAAAH] Synth rejection sound played!");
}

// ================================================================
// SYNTH ACCEPTANCE: Triumphant rising fanfare
// ================================================================
function synthVictory(volume) {
  const ctx = new AudioContext();
  const now = ctx.currentTime;
  const duration = 3.0;

  const n1 = createNote(ctx, now, 523.25, 0.0, 0.4, volume * 0.4, "triangle");
  const n2 = createNote(ctx, now, 659.25, 0.12, 0.4, volume * 0.4, "triangle");
  const n3 = createNote(ctx, now, 783.99, 0.24, 0.5, volume * 0.45, "triangle");
  const n4 = createNote(ctx, now, 1046.50, 0.36, 2.0, volume * 0.5, "triangle");

  const bass = ctx.createOscillator();
  const bassGain = ctx.createGain();
  bass.type = "sine";
  bass.frequency.value = 130.81;
  bassGain.gain.setValueAtTime(0, now + 0.3);
  bassGain.gain.linearRampToValueAtTime(volume * 0.35, now + 0.5);
  bassGain.gain.setValueAtTime(volume * 0.35, now + 1.5);
  bassGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  bass.connect(bassGain);

  const shimmer1 = ctx.createOscillator();
  const shimmerGain1 = ctx.createGain();
  shimmer1.type = "sine";
  shimmer1.frequency.setValueAtTime(2093, now + 0.5);
  shimmer1.frequency.linearRampToValueAtTime(2637, now + 1.0);
  shimmerGain1.gain.setValueAtTime(0, now + 0.5);
  shimmerGain1.gain.linearRampToValueAtTime(volume * 0.08, now + 0.7);
  shimmerGain1.gain.exponentialRampToValueAtTime(0.001, now + 2.5);
  shimmer1.connect(shimmerGain1);

  const shimmer2 = ctx.createOscillator();
  const shimmerGain2 = ctx.createGain();
  shimmer2.type = "sine";
  shimmer2.frequency.setValueAtTime(3136, now + 0.6);
  shimmerGain2.gain.setValueAtTime(0, now + 0.6);
  shimmerGain2.gain.linearRampToValueAtTime(volume * 0.05, now + 0.8);
  shimmerGain2.gain.exponentialRampToValueAtTime(0.001, now + 2.0);
  shimmer2.connect(shimmerGain2);

  const convolver = ctx.createConvolver();
  const reverbLength = ctx.sampleRate * 2;
  const reverbBuffer = ctx.createBuffer(2, reverbLength, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = reverbBuffer.getChannelData(ch);
    for (let i = 0; i < reverbLength; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / reverbLength, 2);
    }
  }
  convolver.buffer = reverbBuffer;

  const masterGain = ctx.createGain();
  masterGain.gain.value = 1.0;
  const dryGain = ctx.createGain();
  dryGain.gain.value = 0.6;
  const wetGain = ctx.createGain();
  wetGain.gain.value = 0.5;

  const allGains = [...n1.gains, ...n2.gains, ...n3.gains, ...n4.gains, bassGain, shimmerGain1, shimmerGain2];
  const allOscs = [...n1.oscs, ...n2.oscs, ...n3.oscs, ...n4.oscs, bass, shimmer1, shimmer2];

  allGains.forEach((g) => {
    g.connect(dryGain);
    g.connect(convolver);
  });

  dryGain.connect(masterGain);
  convolver.connect(wetGain);
  wetGain.connect(masterGain);
  masterGain.connect(ctx.destination);

  allOscs.forEach((o) => {
    o.start(now);
    o.stop(now + duration);
  });

  setTimeout(() => ctx.close(), (duration + 1.5) * 1000);
  console.log("[FAAAAH] Synth victory sound played!");
}

function createNote(ctx, baseTime, freq, delay, noteDuration, vol, type) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t = baseTime + delay;

  osc.type = type || "triangle";
  osc.frequency.value = freq;

  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.04);
  gain.gain.setValueAtTime(vol, t + noteDuration * 0.6);
  gain.gain.exponentialRampToValueAtTime(0.001, t + noteDuration);

  osc.connect(gain);
  return { oscs: [osc], gains: [gain] };
}
