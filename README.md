# CadenceLock (Lite) — Keystroke Rhythm Authenticator

A behavioural-authentication demo built with **Vanilla HTML, CSS and JavaScript** for Script Wars 2026.

![CadenceLock dashboard preview](docs/cadencelock-deployment-preview.png)

![alt text](<Screenshot 2026-12-20 205448.png>)
![alt text](<Screenshot 2026-12-20 205721.png>)
*Dashboard preview captured from the successful Vercel deployment. The preview shows the initial, not-yet-enrolled state.*

## Features

- Enrol a custom 4–32 character passphrase across three consecutive samples.
- Capture inter-key timing with the High Resolution Time API (`performance.now()`).
- Ignore held-key repeats (`event.repeat`) and modifier keys such as Shift.
- Block paste and drag/drop input.
- Keep text and timestamps aligned: only append-at-end typing and end-of-input Backspace are accepted; Delete and middle-of-text edits are blocked.
- Store the position-wise average interval profile in browser `localStorage`.
- Verify with a configurable allowed-deviation slider.
- Switch between Normalized Rhythm Mode and Strict Millisecond Mode.
- Display expected-versus-actual cadence bars, a numeric match score, access feedback, and the last five attempts.
- Use semantic HTML landmarks, a form for the capture controls, and an `<output>` element for the score.
- Responsive layout and keyboard-visible focus styling.

## Run locally

1. Download or clone this repository.
2. Open `index.html` in a modern browser, or use VS Code Live Server.
3. Enter a passphrase of 4–32 characters and type it three times. The typing field clears after each of the first two accepted samples.
4. Switch to **Verify** and type the enrolled passphrase again.

No build step or JavaScript dependencies are required.

## How the algorithm works

For keydown timestamps `t[0] ... t[n-1]`, the inter-key interval array is calculated by `getIntervals()`:

```js
function getIntervals(times) {
  const gaps = [];
  for (let i = 1; i < times.length; i++) {
    gaps.push(Math.max(0, times[i] - times[i - 1]));
  }
  return gaps;
}
```

The three enrollment interval arrays are averaged position-by-position to create the stored baseline.

In **Normalized Rhythm Mode**, `normalize()` divides each interval array by its own mean. This compares the relative shape of the rhythm while reducing the effect of overall typing speed. In **Strict Millisecond Mode**, raw intervals are compared.

`scoreAttempt()` computes the mean relative error for each corresponding gap:

```js
relativeError = Math.abs(actual - expected) / Math.max(expected, 1);
score = Math.max(0, Math.round((1 - mean(relativeErrors)) * 100));
```

The tolerance slider is the maximum mean relative error accepted. It changes the **acceptance decision**, not the calculated score.

## README questions

### 1. Five letters, two Backspaces, then Shift + a capital letter: how are timestamps kept aligned?

In the `keydown` handler, `event.repeat` is ignored. The `Shift` modifier key is not recorded because it is not a printable one-character key; the capital letter typed while Shift is held is recorded normally because `event.key` is the actual printable character.

A Backspace is allowed only when the caret is at the end and there is no selection. It removes the last timestamp using `timestamps.pop()`. Backspace in the middle and Delete are prevented, so a character cannot be removed without its corresponding timestamp. The `input` handler also reconciles the timestamp count with the text length as a defensive check.

Relevant code from `script.js`:

```js
ui.typing.addEventListener("keydown", (event) => {
  if (event.repeat) {
    event.preventDefault();
    return;
  }

  if (event.key === "Backspace") {
    if (
      ui.typing.selectionStart !== ui.typing.selectionEnd ||
      ui.typing.selectionStart !== ui.typing.value.length
    ) {
      event.preventDefault();
      return;
    }
    if (ui.typing.selectionStart > 0) timestamps.pop();
    return;
  }

  if (event.key === "Delete") {
    event.preventDefault();
    return;
  }

  if (event.key.startsWith("Arrow") ||
      ["Home", "End", "Tab", "Shift", "Control", "Alt", "Meta", "CapsLock", "Enter"].includes(event.key)) {
    return;
  }

  if (event.key.length === 1) {
    timestamps.push(performance.now());
  }
});
```

For five accepted letters, there are five timestamps. Two end Backspaces pop two timestamps. Holding Shift adds none; typing the capital letter adds one. The resulting text and timestamp arrays each contain four entries.

### 2. Expected gap 200 ms, actual gap 300 ms: what exact score is produced, and what changes when tolerance is moved?

In **Strict Millisecond Mode**:

```text
relative error = abs(300 - 200) / 200 = 0.5
score = round((1 - 0.5) * 100) = 50%
```

- At 35% tolerance, the 50% deviation is greater than the allowed 35%, so access is denied.
- At 50% tolerance, the deviation equals the allowed threshold, so access is granted.
- Moving tolerance does not change the 50% score; it changes only whether the attempt is accepted.

**Normalized-mode caveat:** with only one interval, each one-element array normalizes to `[1]`, so the score is 100%. The 200 ms versus 300 ms example therefore demonstrates the 50% result in Strict Millisecond Mode.

## Validation notes

- `node --check script.js` passes (JavaScript syntax check).
- The deployed app was opened and enrollment plus a successful verification attempt were observed during development.
- The browser-console zero-error requirement should be checked in DevTools on the final deployed revision; a Node syntax check alone does not prove that no browser runtime errors occur.

## Deployment

The project is static. Import the repository root into Vercel with **Framework Preset: Other** and no build command or output directory. GitHub Pages or Netlify can also host it.

## Privacy note

This demo stores the passphrase and rhythm profile in browser `localStorage` so the app can verify later. Do not use a real password. This is a learning demonstration, not production-grade biometric authentication.
