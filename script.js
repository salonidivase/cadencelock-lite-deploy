(() => {
  "use strict";

  const STORAGE_KEY = "cadencelock_profile_v1";
  const HISTORY_KEY = "cadencelock_history_v1";
  const $ = (id) => document.getElementById(id);

  const ui = {
    form: $("captureForm"), passphrase: $("passphrase"), typing: $("typingInput"), enrollTab: $("enrollTab"),
    verifyTab: $("verifyTab"), action: $("actionBtn"), actionText: $("actionText"),
    clear: $("clearBtn"), feedback: $("feedback"), tolerance: $("tolerance"),
    toleranceValue: $("toleranceValue"), normalized: $("normalizedMode"),
    strict: $("strictMode"), chart: $("cadenceChart")
  };

  let mode = "enroll";
  let timestamps = [];
  let samples = [];
  let enrolledPhrase = "";
  let profile = loadProfile();
  let history = loadHistory();
  let lastIntervals = [];

  function loadProfile() {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (value && typeof value.phrase === "string" && Array.isArray(value.intervals)) return value;
    } catch (error) { console.warn("Could not read saved profile:", error); }
    return null;
  }
  function loadHistory() {
    try {
      const value = JSON.parse(localStorage.getItem(HISTORY_KEY));
      return Array.isArray(value) ? value.slice(0, 5) : [];
    } catch { return []; }
  }
  function saveProfile(value) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(value)); return true; }
    catch { setFeedback("Could not save profile. Check browser storage settings.", "error"); return false; }
  }
  function setFeedback(message, type = "") {
    ui.feedback.textContent = message;
    ui.feedback.className = "feedback" + (type ? " " + type : "");
  }
  function getIntervals(times) {
    const gaps = [];
    for (let i = 1; i < times.length; i++) gaps.push(Math.max(0, times[i] - times[i - 1]));
    return gaps;
  }
  function resetTyping() {
    timestamps = [];
    ui.typing.value = "";
    ui.typing.disabled = mode === "enroll" ? !ui.passphrase.value.trim() : !profile;
    $("charCount").textContent = "0 characters";
    $("captureState").innerHTML = '<i class="status-dot"></i> WAITING FOR INPUT';
    renderChart([], []);
    updateAction();
  }
  function updateAction() {
    const phrase = mode === "enroll" ? ui.passphrase.value : profile?.phrase;
    const count = ui.typing.value.length;
    const ready = Boolean(phrase && phrase.length >= 4 && count > 0);
    ui.action.disabled = !ready;
    ui.actionText.textContent = mode === "enroll" ? (ready ? `Save sample ${samples.length + 1} of 3` : "Enter a passphrase to begin") : (ready ? "Verify typing rhythm" : "Type your passphrase");
  }
  function setMode(next) {
    mode = next;
    const enrolling = mode === "enroll";
    ui.enrollTab.classList.toggle("active", enrolling);
    ui.verifyTab.classList.toggle("active", !enrolling);
    ui.enrollTab.setAttribute("aria-selected", String(enrolling));
    ui.verifyTab.setAttribute("aria-selected", String(!enrolling));
    $("modeTitle").textContent = enrolling ? "Enroll your rhythm" : "Verify your identity";
    $("modeDescription").textContent = enrolling ? "Create a passphrase and type it three times to establish your baseline." : "Type your saved passphrase naturally. Your rhythm will be compared with your enrolled profile.";
    $("modeChip").textContent = enrolling ? "ENROLLMENT" : "VERIFICATION";
    $("passphraseGroup").hidden = !enrolling;
    $("typingLabel").textContent = enrolling ? "TYPE YOUR PASSPHRASE" : "RE-ENTER YOUR PASSPHRASE";
    $("progressText").textContent = enrolling ? `SAMPLE ${samples.length} OF 3` : "AUTHENTICATION ATTEMPT";
    $("progressPercent").textContent = enrolling ? `${Math.round(samples.length / 3 * 100)}%` : "READY";
    $("progressFill").style.width = enrolling ? `${samples.length / 3 * 100}%` : "0%";
    $("sampleDots").style.display = enrolling ? "flex" : "none";
    ui.typing.placeholder = enrolling ? "Start typing here…" : "Enter your enrolled passphrase…";
    if (!enrolling && profile) {
      ui.typing.disabled = false;
      setFeedback("Profile loaded. Type your passphrase to verify.", "");
    } else if (enrolling) {
      ui.typing.disabled = !ui.passphrase.value.trim();
      setFeedback("Enter a passphrase above to begin enrollment.", "");
    } else {
      ui.typing.disabled = true;
      setFeedback("No enrolled profile found. Complete enrollment first.", "error");
    }
    $("modeLabel").textContent = ui.normalized.checked ? "NORMALIZED" : "STRICT MS";
    resetTyping();
    updateProfileUI();
  }
  function updateProfileUI() {
    $("profileStatus").textContent = profile ? "ENROLLED" : "NOT ENROLLED";
    $("profileDot").style.background = profile ? "var(--mint)" : "var(--amber)";
    $("profileHint").textContent = profile ? "Rhythm profile stored locally" : "No rhythm profile found";
    $("sampleCount").innerHTML = `${profile ? 3 : samples.length} <em>/ 3</em>`;
    $("sampleDots").querySelectorAll("i").forEach((dot, i) => dot.classList.toggle("done", i < samples.length));
    if (mode === "enroll") {
      $("progressText").textContent = `SAMPLE ${samples.length} OF 3`;
      $("progressPercent").textContent = `${Math.round(samples.length / 3 * 100)}%`;
      $("progressFill").style.width = `${samples.length / 3 * 100}%`;
    }
  }
  function renderChart(expected, actual) {
    if (!expected.length && !actual.length) {
      ui.chart.innerHTML = '<div class="chart-empty"><span>⌁</span><p>Your rhythm visualisation will appear here</p><small>Complete a sample to see the timing pattern</small></div>';
      $("chartSummary").textContent = "NO TIMING DATA";
      return;
    }
    const length = Math.max(expected.length, actual.length);
    const max = Math.max(100, ...expected, ...actual);
    ui.chart.innerHTML = "";
    for (let i = 0; i < length; i++) {
      const group = document.createElement("div");
      group.className = "bar-group";
      const pair = document.createElement("div");
      pair.className = "bar-pair";
      const e = document.createElement("div");
      e.className = "bar expected-bar";
      const a = document.createElement("div");
      a.className = "bar actual-bar";
      e.style.height = expected[i] == null ? "0%" : `${Math.max(2, expected[i] / max * 100)}%`;
      a.style.height = actual[i] == null ? "0%" : `${Math.max(2, actual[i] / max * 100)}%`;
      e.title = expected[i] == null ? "No expected interval" : `Expected: ${expected[i].toFixed(0)} ms`;
      a.title = actual[i] == null ? "No actual interval" : `Actual: ${actual[i].toFixed(0)} ms`;
      pair.append(e, a);
      const index = document.createElement("span");
      index.className = "bar-index";
      index.textContent = i + 1;
      group.append(pair, index);
      ui.chart.append(group);
    }
    $("chartSummary").textContent = `${actual.length} ACTUAL GAP${actual.length === 1 ? "" : "S"} · ${expected.length} EXPECTED`;
  }
  function normalize(values) {
    const mean = values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
    return values.map(value => value / (mean || 1));
  }
  function scoreAttempt(expectedRaw, actualRaw, normalized) {
    if (expectedRaw.length !== actualRaw.length || !expectedRaw.length) return { score: 0, error: 1 };
    const expected = normalized ? normalize(expectedRaw) : expectedRaw;
    const actual = normalized ? normalize(actualRaw) : actualRaw;
    let totalError = 0;
    for (let i = 0; i < expected.length; i++) {
      totalError += Math.abs(actual[i] - expected[i]) / Math.max(expected[i], 1);
    }
    const error = totalError / expected.length;
    return { score: Math.max(0, Math.round((1 - error) * 100)), error };
  }
  function saveHistory(entry) {
    history.unshift(entry);
    history = history.slice(0, 5);
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); } catch {}
    renderHistory();
  }
  function renderHistory() {
    $("historyCount").textContent = `${history.length} / 5`;
    const list = $("historyList");
    list.innerHTML = "";
    if (!history.length) {
      list.innerHTML = '<div class="history-empty">No attempts recorded yet.</div>';
      return;
    }
    history.forEach(item => {
      const row = document.createElement("div");
      row.className = "history-item";
      const left = document.createElement("div");
      left.className = "history-left";
      const icon = document.createElement("span");
      icon.className = "history-icon" + (item.allowed ? "" : " denied");
      icon.textContent = item.allowed ? "✓" : "×";
      const textWrap = document.createElement("div");
      const title = document.createElement("strong");
      title.textContent = item.allowed ? "Access granted" : "Access denied";
      const time = document.createElement("small");
      time.textContent = item.time;
      textWrap.append(title, time);
      left.append(icon, textWrap);
      const score = document.createElement("span");
      score.className = "history-score" + (item.allowed ? "" : " denied");
      score.textContent = `${item.score}%`;
      row.append(left, score);
      list.append(row);
    });
  }
  function showResult(score, allowed, message) {
    $("scoreValue").textContent = `${score}%`;
    $("scoreRing").style.background = `conic-gradient(${allowed ? "var(--mint)" : "var(--red)"} ${score * 3.6}deg,#243247 0deg)`;
    $("resultStatus").textContent = allowed ? "ACCESS GRANTED" : "ACCESS DENIED";
    $("resultStatus").style.color = allowed ? "var(--mint)" : "var(--red)";
    $("resultDescription").textContent = message;
  }

  ui.passphrase.addEventListener("input", () => {
    const value = ui.passphrase.value;
    ui.typing.disabled = value.trim().length < 4;
    if (samples.length && value !== enrolledPhrase) {
      samples = [];
      enrolledPhrase = "";
      updateProfileUI();
      setFeedback("Passphrase changed. Enrollment samples have been reset.", "error");
    }
    updateAction();
  });

  // Prevent accidental form navigation/submission; this app is client-side only.
  ui.form.addEventListener("submit", event => event.preventDefault());

  // Each accepted printable key contributes exactly one timestamp.
  // Modifier keys (Shift, Ctrl, Alt, Meta) are not printable and are ignored.
  ui.typing.addEventListener("keydown", (event) => {
    if (event.repeat) { event.preventDefault(); return; }
    if ((event.ctrlKey || event.metaKey) && ["v", "x"].includes(event.key.toLowerCase())) {
      event.preventDefault(); return;
    }
    if (event.key === "Backspace") {
      if (ui.typing.selectionStart !== ui.typing.selectionEnd || ui.typing.selectionStart !== ui.typing.value.length) {
        // Only end-of-input deletion is allowed, keeping each character aligned with its timestamp.
        event.preventDefault();
        setFeedback("Use Backspace at the end of the text to correct the last character.", "error");
        return;
      }
      if (ui.typing.selectionStart > 0) timestamps.pop();
      setTimeout(() => {
        if (ui.typing.value.length < timestamps.length) timestamps.length = ui.typing.value.length;
        $("charCount").textContent = `${ui.typing.value.length} characters`;
        lastIntervals = getIntervals(timestamps);
        renderChart(profile?.intervals || [], lastIntervals);
        updateAction();
      }, 0);
      return;
    }
    if (event.key === "Delete") {
      // Delete can remove a character without removing its matching timestamp.
      event.preventDefault();
      setFeedback("Use the Clear Input control or Backspace at the end to edit safely.", "error");
      return;
    }
    if (event.key.startsWith("Arrow") || ["Home", "End", "Tab", "Shift", "Control", "Alt", "Meta", "CapsLock", "Enter"].includes(event.key)) {
      if (event.key === "Enter") event.preventDefault();
      return;
    }
    if (event.key.length === 1) {
      // Keep the capture append-only so timestamp index always matches character index.
      if (ui.typing.selectionStart !== ui.typing.value.length || ui.typing.selectionEnd !== ui.typing.value.length) {
        event.preventDefault();
        setFeedback("Continue typing at the end of the passphrase.", "error");
        return;
      }
      if (ui.typing.value.length >= 32) { event.preventDefault(); return; }
      timestamps.push(performance.now());
      $("captureState").innerHTML = '<i class="status-dot"></i> CAPTURING RHYTHM';
      setFeedback("Keystroke captured. Keep typing naturally.", "");
    }
  });
  ui.typing.addEventListener("input", () => {
    // Defensive reconciliation for browser/input-method changes.
    if (ui.typing.value.length < timestamps.length) timestamps.length = ui.typing.value.length;
    if (ui.typing.value.length > timestamps.length) {
      // Un-timestamped text (e.g. IME/autofill) is rejected rather than fabricating timing.
      ui.typing.value = ui.typing.value.slice(0, timestamps.length);
    }
    $("charCount").textContent = `${ui.typing.value.length} characters`;
    lastIntervals = getIntervals(timestamps);
    renderChart(profile?.intervals || [], lastIntervals);
    updateAction();
  });
  ["paste", "drop"].forEach(type => ui.typing.addEventListener(type, event => {
    event.preventDefault();
    setFeedback("Clipboard input is disabled. Please type every character.", "error");
  }));
  ui.typing.addEventListener("contextmenu", event => event.preventDefault());

  ui.action.addEventListener("click", () => {
    const phrase = mode === "enroll" ? ui.passphrase.value : profile?.phrase;
    const typed = ui.typing.value;
    if (!phrase || typed !== phrase) {
      if (mode === "verify") {
        showResult(0, false, "The passphrase did not match the enrolled phrase.");
        saveHistory({ allowed: false, score: 0, time: new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}) });
      }
      setFeedback("Passphrase does not match. Check the text and try again.", "error");
      return;
    }
    const intervals = getIntervals(timestamps);
    if (intervals.length !== phrase.length - 1) {
      setFeedback("Timing capture is incomplete. Clear the field and type again.", "error");
      return;
    }
    if (mode === "enroll") {
      if (!enrolledPhrase) enrolledPhrase = phrase;
      if (phrase !== enrolledPhrase) {
        samples = []; enrolledPhrase = phrase;
      }
      samples.push(intervals);
      updateProfileUI();
      renderChart([], intervals);
      if (samples.length < 3) {
        setFeedback(`Sample ${samples.length} captured. Clear the field, then type the same passphrase again.`, "success");
        ui.typing.value = "";
        timestamps = [];
        $("charCount").textContent = "0 characters";
        $("captureState").innerHTML = '<i class="status-dot"></i> WAITING FOR INPUT';
        updateAction();
      } else {
        const count = samples[0].length;
        const average = Array.from({length: count}, (_, index) =>
          samples.reduce((sum, sample) => sum + sample[index], 0) / samples.length
        );
        const nextProfile = { phrase, intervals: average, createdAt: new Date().toISOString(), samples: 3 };
        if (saveProfile(nextProfile)) {
          profile = nextProfile;
          setFeedback("Enrollment complete! Your rhythm profile has been saved in this browser.", "success");
          updateProfileUI();
          renderChart(average, intervals);
          showResult(100, true, "Your baseline rhythm is now stored locally. Switch to Verify to test it.");
          ui.action.disabled = true;
          ui.actionText.textContent = "Enrollment complete";
        }
      }
    } else {
      const normalized = ui.normalized.checked;
      const result = scoreAttempt(profile.intervals, intervals, normalized);
      const allowedDeviation = Number(ui.tolerance.value) / 100;
      const allowed = result.error <= allowedDeviation;
      showResult(result.score, allowed, allowed
        ? `Timing deviation ${(result.error * 100).toFixed(1)}% is within your ${ui.tolerance.value}% tolerance.`
        : `Timing deviation ${(result.error * 100).toFixed(1)}% exceeds your ${ui.tolerance.value}% tolerance.`);
      setFeedback(allowed ? "Rhythm matched. Access granted." : "Rhythm did not match closely enough. Access denied.", allowed ? "success" : "error");
      saveHistory({ allowed, score: result.score, time: new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}) });
      renderChart(profile.intervals, intervals);
      ui.action.disabled = true;
      ui.actionText.textContent = "Attempt evaluated";
    }
  });

  ui.clear.addEventListener("click", () => {
    resetTyping();
    setFeedback("Input cleared. Type your passphrase again.", "");
    ui.typing.focus();
  });
  ui.enrollTab.addEventListener("click", () => setMode("enroll"));
  ui.verifyTab.addEventListener("click", () => setMode("verify"));
  ui.tolerance.addEventListener("input", () => ui.toleranceValue.textContent = `${ui.tolerance.value}%`);
  ui.normalized.addEventListener("change", () => {
    if (ui.normalized.checked) ui.strict.checked = false;
    else if (!ui.strict.checked) ui.normalized.checked = true;
    $("modeLabel").textContent = ui.normalized.checked ? "NORMALIZED" : "STRICT MS";
  });
  ui.strict.addEventListener("change", () => {
    if (ui.strict.checked) ui.normalized.checked = false;
    else if (!ui.normalized.checked) ui.normalized.checked = true;
    $("modeLabel").textContent = ui.normalized.checked ? "NORMALIZED" : "STRICT MS";
  });

  renderHistory();
  updateProfileUI();
  setMode("enroll");
  if (profile) {
    $("profileStatus").textContent = "ENROLLED";
    $("profileDot").style.background = "var(--mint)";
    $("profileHint").textContent = "Rhythm profile stored locally";
  }
})();