// ============================================================
// FAAAAH Extension - Gmail Content Script
// Monitors Gmail for rejection AND acceptance emails
// Triggers sounds + visual effects for each
// ============================================================

(() => {
  "use strict";

  // ---- SAFE MESSAGE SENDER ----
  // Wraps chrome.runtime.sendMessage to handle invalidated context
  function safeSendMessage(msg) {
    try {
      if (chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage(msg).catch(() => {
          console.warn("[FAAAAH] Extension context lost. Refresh Gmail to reconnect.");
        });
      } else {
        console.warn("[FAAAAH] Extension context invalidated. Refresh Gmail to reconnect.");
      }
    } catch (e) {
      console.warn("[FAAAAH] Extension context invalidated. Refresh Gmail to reconnect.");
    }
  }

  // ---- REJECTION DETECTION PATTERNS ----
  const REJECTION_PATTERNS = {
    direct: [
      /we(\s+have)?\s+(decided\s+)?(to\s+)?(not\s+)?(to\s+)?move\s+forward\s+with\s+(other|different)\s+candidate/i,
      /we\s+will\s+not\s+be\s+(moving|going)\s+forward/i,
      /we('ve|(\s+have))?\s+(decided\s+to\s+)?(go|move|proceed)\s+with\s+(another|other|a\s+different)\s+candidate/i,
      /we\s+regret\s+to\s+inform\s+you/i,
      /after\s+careful\s+consideration.*?(not|won't|decided\s+against)/i,
      /unfortunately.*?(not\s+(been\s+)?select|not\s+moving\s+forward|not\s+proceed|won't\s+be\s+(able|moving)|decided\s+not|unable)/i,
      /we('re|\s+are)\s+unable\s+to\s+offer\s+you/i,
      /position\s+has\s+been\s+filled/i,
      /role\s+has\s+been\s+filled/i,
      /not\s+been\s+selected\s+(for|to\s+move)/i,
      /your\s+application.*?unsuccessful/i,
      /we\s+will\s+not\s+be\s+extending\s+(an\s+)?offer/i,
      /decided\s+to\s+pursue\s+other\s+candidates/i,
      /not\s+the\s+right\s+fit\s+(at\s+this\s+time|for\s+this\s+(role|position))/i,
    ],
    polite: [
      /thank\s+you\s+for\s+(your\s+)?(interest|applying|taking\s+the\s+time).*?(however|but|unfortunately|regret)/i,
      /we\s+appreciate\s+(your\s+)?(interest|time|application).*?(however|but|unfortunately|at\s+this\s+time)/i,
      /it\s+was\s+a\s+pleasure\s+(meeting|speaking|interviewing).*?(however|but|unfortunately|decided)/i,
    ],
    application: [
      /your\s+application.*?(has\s+been|was)\s+(reviewed|considered).*?(not|unfortunately|however|regret)/i,
      /after\s+review(ing)?\s+(your|all).*?(not|unfortunately|decided|other\s+candidate)/i,
      /we('ve|\s+have)\s+reviewed\s+your.*?(not\s+a\s+match|other\s+direction|different\s+direction)/i,
      /not\s+moving\s+forward\s+with\s+your\s+(application|candidacy)/i,
    ],
    soft: [
      /encourage\s+you\s+to\s+(apply|reapply)\s+(again\s+)?in\s+the\s+future/i,
      /keep\s+your\s+(resume|application|cv)\s+on\s+file/i,
      /wish\s+you\s+(the\s+best|all\s+the\s+best|luck|success)\s+(in\s+your|with\s+your)\s+(search|future|career)/i,
    ],
  };

  // ---- ACCEPTANCE DETECTION PATTERNS ----
  const ACCEPTANCE_PATTERNS = {
    direct: [
      /we('re|\s+are)\s+(pleased|excited|happy|thrilled|delighted)\s+to\s+(offer|extend|inform)/i,
      /congratulations.*?(offer|accepted|selected|welcome\s+to\s+the\s+team)/i,
      /we\s+would\s+like\s+to\s+(offer|extend)\s+(you\s+)?(a\s+|the\s+)?(position|role|job|offer)/i,
      /offer\s+of\s+employment/i,
      /welcome\s+to\s+the\s+team/i,
      /we('d|\s+would)\s+like\s+to\s+extend\s+(a\s+|an\s+)?formal\s+offer/i,
      /you('ve|\s+have)\s+been\s+selected\s+for\s+(the|this)\s+(position|role)/i,
      /pleased\s+to\s+confirm\s+(your|the)\s+(offer|position|role|appointment)/i,
      /we('re|\s+are)\s+offering\s+you\s+(the|a)\s+(position|role)/i,
    ],
    offer_details: [
      /your\s+(starting|base)\s+(salary|compensation)\s+(will\s+be|is)/i,
      /start\s+date.*?(will\s+be|is|would\s+be)/i,
      /please\s+(review|sign)\s+(the\s+)?(attached\s+)?offer\s+(letter|package)/i,
      /attached\s+(is|you('ll|\s+will)\s+find)\s+(your\s+)?offer\s+letter/i,
      /your\s+offer\s+(letter|package)\s+is\s+(attached|enclosed)/i,
    ],
    interview_advance: [
      /we('d|\s+would)\s+like\s+to\s+(invite|schedule)\s+you\s+(for|to)\s+(a|an|the)\s+(next|final|second|third|on-?site|technical)\s+(round|interview|stage)/i,
      /move\s+(you\s+)?forward\s+(to|with|in)\s+(the\s+)?(next|final|second)\s+(round|stage|step)/i,
      /advance\s+(you\s+)?(to|into)\s+(the\s+)?(next|final)\s+(round|stage)/i,
      /like\s+to\s+proceed\s+with\s+(your\s+)?candidacy/i,
    ],
    positive: [
      /we\s+were\s+(very\s+)?(impressed|excited)\s+(by|with|about)\s+(your|the)\s+(interview|application|background)/i,
      /strong\s+candidate\s+and\s+we('d|\s+would)\s+like/i,
      /everyone\s+(here\s+)?(really\s+)?(enjoyed|loved)\s+(meeting|speaking\s+with)\s+you/i,
    ],
  };

  // ---- SUBJECT-LINE PATTERNS ----
  // These are short, high-signal phrases commonly found in email subjects.
  // A single match here is enough to trigger (score 2 each).
  const REJECTION_SUBJECT_PATTERNS = [
    /unfortunately/i,
    /regret\s+to/i,
    /not\s+selected/i,
    /application\s+(update|status|rejected|unsuccessful)/i,
    /your\s+application.*?(unfortunately|rejected|unsuccessful|closed)/i,
    /position\s+(filled|closed)/i,
    /role\s+(filled|closed)/i,
    /rejection/i,
    /we\s+will\s+not/i,
    /unable\s+to\s+offer/i,
    /not\s+moving\s+forward/i,
    /decided\s+not/i,
    /sorry.*?(not|unable|different|another)/i,
    /thank\s+you.*?(however|but\s+unfortunately)/i,
    /update\s+on\s+your\s+(application|candidacy).*?(unfortunately|regret|not)/i,
  ];

  const ACCEPTANCE_SUBJECT_PATTERNS = [
    /congratulations/i,
    /offer\s+(letter|of\s+employment|package|enclosed|attached)/i,
    /you('re|\s+are)\s+(hired|selected|accepted)/i,
    /welcome\s+(to\s+the\s+team|aboard)/i,
    /pleased\s+to\s+(offer|inform)/i,
    /excited\s+to\s+(offer|extend|welcome)/i,
    /job\s+offer/i,
    /formal\s+offer/i,
    /next\s+(round|interview|step)/i,
    /interview\s+(invitation|scheduled|request)/i,
    /move\s+forward/i,
    /advancing\s+(your|to)/i,
  ];

  const MIN_CONFIDENCE_SCORE = 1;
  let processedEmails = new Set();
  let storageReady = false;

  // Load processed email IDs from storage so we don't re-trigger after reloads
  try {
    chrome.storage.local.get({ processedIds: [] }, (data) => {
      processedEmails = new Set(data.processedIds || []);
      storageReady = true;
      console.log(`[FAAAAH] Loaded ${processedEmails.size} processed email IDs from storage`);
    });
  } catch (e) {
    storageReady = true; // Proceed anyway with empty set
  }

  // Persist processed IDs to storage (debounced to avoid excessive writes)
  let saveTimeout = null;
  function saveProcessedIds() {
    if (saveTimeout) clearTimeout(saveTimeout);
    saveTimeout = setTimeout(() => {
      try {
        // Keep only the last 500 IDs to avoid storage bloat
        const ids = [...processedEmails].slice(-500);
        chrome.storage.local.set({ processedIds: ids });
      } catch (e) {
        // Storage may be unavailable if context invalidated
      }
    }, 2000);
  }

  // ---- VISUAL EFFECTS ----

  function injectStyles() {
    if (document.getElementById("faaaah-styles")) return;

    const style = document.createElement("style");
    style.id = "faaaah-styles";
    style.textContent = `
      @keyframes faaaah-shake {
        0%, 100% { transform: translate(0, 0); }
        10% { transform: translate(-8px, -4px); }
        20% { transform: translate(6px, 5px); }
        30% { transform: translate(-5px, -3px); }
        40% { transform: translate(7px, 2px); }
        50% { transform: translate(-4px, 4px); }
        60% { transform: translate(3px, -6px); }
        70% { transform: translate(-6px, 3px); }
        80% { transform: translate(4px, -2px); }
        90% { transform: translate(-2px, 5px); }
      }

      .faaaah-rejection-flash {
        position: fixed;
        top: 0; left: 0; right: 0; bottom: 0;
        background: radial-gradient(ellipse at center, rgba(255,0,0,0.3) 0%, rgba(139,0,0,0.5) 100%);
        z-index: 2147483647;
        pointer-events: none;
        animation: faaaah-flash-fade 1.5s ease-out forwards;
      }

      .faaaah-rejection-text {
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%) scale(0);
        font-family: 'Impact', 'Arial Black', sans-serif;
        font-size: 120px;
        font-weight: 900;
        color: #ff2222;
        text-shadow: 0 0 40px rgba(255,0,0,0.8), 0 0 80px rgba(255,0,0,0.4), 4px 4px 0 #8b0000;
        z-index: 2147483647;
        pointer-events: none;
        letter-spacing: 12px;
        animation: faaaah-text-pop 2s ease-out forwards;
      }

      @keyframes faaaah-flash-fade {
        0% { opacity: 1; }
        30% { opacity: 0.8; }
        100% { opacity: 0; }
      }

      @keyframes faaaah-text-pop {
        0% { transform: translate(-50%, -50%) scale(0) rotate(-10deg); opacity: 0; }
        15% { transform: translate(-50%, -50%) scale(1.3) rotate(3deg); opacity: 1; }
        25% { transform: translate(-50%, -50%) scale(1) rotate(0deg); opacity: 1; }
        70% { transform: translate(-50%, -50%) scale(1) rotate(0deg); opacity: 1; }
        100% { transform: translate(-50%, -50%) scale(0.8) rotate(-5deg); opacity: 0; }
      }

      .faaaah-rejection-row {
        box-shadow: inset 4px 0 0 0 #ff4444 !important;
        background: linear-gradient(90deg, rgba(255,68,68,0.08) 0%, transparent 30%) !important;
      }

      .faaaah-acceptance-row {
        box-shadow: inset 4px 0 0 0 #00cc66 !important;
        background: linear-gradient(90deg, rgba(0,204,102,0.08) 0%, transparent 30%) !important;
      }

      .faaaah-acceptance-flash {
        position: fixed;
        top: 0; left: 0; right: 0; bottom: 0;
        background: radial-gradient(ellipse at center, rgba(0,255,100,0.2) 0%, rgba(0,180,80,0.3) 100%);
        z-index: 2147483647;
        pointer-events: none;
        animation: faaaah-flash-fade 2s ease-out forwards;
      }

      .faaaah-acceptance-text {
        position: fixed;
        top: 45%;
        left: 50%;
        transform: translate(-50%, -50%) scale(0);
        font-family: 'Impact', 'Arial Black', sans-serif;
        font-size: 80px;
        font-weight: 900;
        color: #00dd55;
        text-shadow: 0 0 40px rgba(0,255,100,0.8), 0 0 80px rgba(0,255,100,0.4), 3px 3px 0 #006622;
        z-index: 2147483647;
        pointer-events: none;
        letter-spacing: 6px;
        animation: faaaah-text-pop 2.5s ease-out forwards;
      }

      .faaaah-confetti {
        position: fixed;
        z-index: 2147483647;
        pointer-events: none;
      }
    `;
    document.head.appendChild(style);
  }

  function showRejectionEffect() {
    injectStyles();

    const flash = document.createElement("div");
    flash.className = "faaaah-rejection-flash";
    document.body.appendChild(flash);

    const text = document.createElement("div");
    text.className = "faaaah-rejection-text";
    text.textContent = "FAAAAH";
    document.body.appendChild(text);

    document.body.style.animation = "faaaah-shake 0.6s ease-in-out";
    setTimeout(() => { document.body.style.animation = ""; }, 600);

    setTimeout(() => { flash.remove(); text.remove(); }, 2500);
  }

  function showAcceptanceEffect() {
    injectStyles();

    const flash = document.createElement("div");
    flash.className = "faaaah-acceptance-flash";
    document.body.appendChild(flash);

    const text = document.createElement("div");
    text.className = "faaaah-acceptance-text";
    text.textContent = "YOU GOT IT!";
    document.body.appendChild(text);

    spawnConfetti(80);

    setTimeout(() => { flash.remove(); text.remove(); }, 3500);
  }

  function spawnConfetti(count) {
    const colors = [
      "#ff0000", "#ff8800", "#ffff00", "#00ff00",
      "#00ccff", "#8800ff", "#ff00ff", "#ffffff",
      "#00dd55", "#ffdd00", "#ff4488", "#44ddff",
    ];
    const shapes = ["square", "circle", "strip"];

    for (let i = 0; i < count; i++) {
      const confetti = document.createElement("div");
      confetti.className = "faaaah-confetti";

      const color = colors[Math.floor(Math.random() * colors.length)];
      const shape = shapes[Math.floor(Math.random() * shapes.length)];
      const startX = Math.random() * window.innerWidth;
      const startY = -20 - Math.random() * 100;
      const size = 6 + Math.random() * 10;
      const duration = 2 + Math.random() * 2;
      const delay = Math.random() * 0.8;
      const wobble = (Math.random() - 0.5) * 200;

      confetti.style.left = `${startX}px`;
      confetti.style.top = `${startY}px`;
      confetti.style.width = shape === "strip" ? `${size * 0.4}px` : `${size}px`;
      confetti.style.height = shape === "strip" ? `${size * 2}px` : `${size}px`;
      confetti.style.background = color;
      confetti.style.borderRadius = shape === "circle" ? "50%" : shape === "strip" ? "2px" : "0";

      confetti.animate([
        { transform: `translateY(0) translateX(0) rotate(0deg)`, opacity: 1 },
        { transform: `translateY(${window.innerHeight + 50}px) translateX(${wobble}px) rotate(${360 + Math.random() * 720}deg)`, opacity: 0 },
      ], {
        duration: duration * 1000,
        delay: delay * 1000,
        easing: "cubic-bezier(0.25, 0.46, 0.45, 0.94)",
        fill: "forwards",
      });

      document.body.appendChild(confetti);
      setTimeout(() => { confetti.remove(); }, (duration + delay + 0.5) * 1000);
    }
  }

  // ---- GMAIL DOM HELPERS ----

  function getEmailRows() {
    return document.querySelectorAll("tr.zA");
  }

  function getEmailText(row) {
    const subject = row.querySelector(".bog, .bqe")?.textContent || "";
    const snippet = row.querySelector(".y2")?.textContent || "";
    const sender = row.querySelector(".yX.xY .yP, .yX.xY .zF")?.textContent || "";
    return { subject, snippet, sender, full: `${subject} ${snippet}`.toLowerCase() };
  }

  function getRowId(row) {
    const text = getEmailText(row);
    // Include sender for uniqueness — two emails with same subject from different senders are different
    return `${text.sender}::${text.subject}::${text.snippet}`.trim();
  }

  function isUnread(row) {
    return row.classList.contains("zE");
  }

  // ---- SCORING ----

  function scorePatterns(text, patterns) {
    let score = 0;
    let matchedPatterns = [];

    for (const [category, patternList] of Object.entries(patterns)) {
      for (const pattern of patternList) {
        if (pattern.test(text)) {
          const weight = category === "direct" ? 2 : 1;
          score += weight;
          matchedPatterns.push({ category, pattern: pattern.source });
        }
      }
    }

    return { score, matchedPatterns };
  }

  function getOpenEmailContent() {
    const emailBody = document.querySelector(".a3s.aiL, .ii.gt");
    if (!emailBody) return null;

    const subject =
      document.querySelector("h2.hP")?.textContent ||
      document.querySelector(".ha h2")?.textContent ||
      "";

    return {
      subject,
      body: emailBody.textContent || "",
      full: `${subject} ${emailBody.textContent}`.toLowerCase(),
    };
  }

  // Score a list of simple patterns (for subject-line matching)
  function scoreSimplePatterns(text, patterns) {
    let score = 0;
    let matched = [];
    for (const pattern of patterns) {
      if (pattern.test(text)) {
        score += 2; // Subject matches are high-signal
        matched.push({ category: "subject", pattern: pattern.source });
      }
    }
    return { score, matchedPatterns: matched };
  }

  function classifyEmail(fullText, subject) {
    // Score against full text (subject + snippet or body)
    const rejection = scorePatterns(fullText, REJECTION_PATTERNS);
    const acceptance = scorePatterns(fullText, ACCEPTANCE_PATTERNS);

    // Also score subject line alone against short patterns
    if (subject) {
      const subjectLower = subject.toLowerCase();
      const rejSubject = scoreSimplePatterns(subjectLower, REJECTION_SUBJECT_PATTERNS);
      const accSubject = scoreSimplePatterns(subjectLower, ACCEPTANCE_SUBJECT_PATTERNS);

      rejection.score += rejSubject.score;
      rejection.matchedPatterns.push(...rejSubject.matchedPatterns);
      acceptance.score += accSubject.score;
      acceptance.matchedPatterns.push(...accSubject.matchedPatterns);
    }

    if (rejection.score >= MIN_CONFIDENCE_SCORE && rejection.score >= acceptance.score) {
      return { type: "rejection", ...rejection };
    }
    if (acceptance.score >= MIN_CONFIDENCE_SCORE) {
      return { type: "acceptance", ...acceptance };
    }
    return null;
  }

  // ---- MAIN SCAN ----

  function scanEmails() {
    if (!storageReady) return; // Wait until processed IDs are loaded

    // Mode 1: Scan inbox rows
    const rows = getEmailRows();
    for (const row of rows) {
      const rowId = getRowId(row);
      if (processedEmails.has(rowId)) continue;

      const emailText = getEmailText(row);
      const result = classifyEmail(emailText.full, emailText.subject);

      if (result) {
        console.log(`[FAAAAH] ${result.type.toUpperCase()} DETECTED (score: ${result.score})`, emailText.subject);

        if (result.type === "rejection") {
          safeSendMessage({ type: "REJECTION_DETECTED", snippet: emailText.subject || emailText.snippet, score: result.score });
          row.classList.add("faaaah-rejection-row");
          row.title = `FAAAAH! Rejection detected (confidence: ${result.score})`;
          showRejectionEffect();
        } else {
          safeSendMessage({ type: "ACCEPTANCE_DETECTED", snippet: emailText.subject || emailText.snippet, score: result.score });
          row.classList.add("faaaah-acceptance-row");
          row.title = `YOU GOT IT! Acceptance detected (confidence: ${result.score})`;
          showAcceptanceEffect();
        }
      }

      // Mark as processed whether it matched or not
      processedEmails.add(rowId);
      saveProcessedIds();
    }

    // Mode 2: Scan currently open email (detail view)
    const openEmail = getOpenEmailContent();
    if (openEmail && openEmail.subject) {
      // Use subject + first 100 chars of body for a more unique ID
      const bodySnip = openEmail.body.substring(0, 100).trim();
      const openId = `open::${openEmail.subject}::${bodySnip}`;
      if (!processedEmails.has(openId)) {
        const result = classifyEmail(openEmail.full, openEmail.subject);
        if (result) {
          console.log(`[FAAAAH] ${result.type.toUpperCase()} in open email (score: ${result.score})`, openEmail.subject);
          if (result.type === "rejection") {
            safeSendMessage({ type: "REJECTION_DETECTED", snippet: openEmail.subject, score: result.score });
            showRejectionEffect();
          } else {
            safeSendMessage({ type: "ACCEPTANCE_DETECTED", snippet: openEmail.subject, score: result.score });
            showAcceptanceEffect();
          }
        }
        processedEmails.add(openId);
        saveProcessedIds();
      }
    }
  }

  // ---- OBSERVER ----

  let scanTimeout = null;
  function debouncedScan() {
    if (scanTimeout) clearTimeout(scanTimeout);
    scanTimeout = setTimeout(() => { scanEmails(); }, 800);
  }

  // Observe document.body (not div[role='main']) because Gmail
  // replaces the main content area when navigating between views,
  // which kills observers attached to child elements.
  const observer = new MutationObserver((mutations) => {
    const dominated = mutations.some((m) => m.addedNodes.length > 0 || (m.type === "attributes" && m.attributeName === "class"));
    if (dominated) debouncedScan();
  });

  function startObserving() {
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });
    console.log("[FAAAAH] Observer started on BODY");

    // Initial scan
    scanEmails();

    // Backup: periodic scan every 5 seconds
    // Catches anything the MutationObserver misses
    // (e.g., Gmail loading new emails via XHR without visible DOM changes)
    setInterval(() => { scanEmails(); }, 5000);
  }

  function waitForGmail() {
    const checkInterval = setInterval(() => {
      const inbox = document.querySelector("div[role='main']") || document.querySelector(".AO");
      if (inbox) {
        clearInterval(checkInterval);
        console.log("[FAAAAH] Gmail detected, starting observer...");
        startObserving();
      }
    }, 1000);

    setTimeout(() => {
      clearInterval(checkInterval);
      console.log("[FAAAAH] Timeout reached, starting observer on body");
      startObserving();
    }, 15000);
  }

  console.log("[FAAAAH] Content script loaded on Gmail");
  waitForGmail();
})();
