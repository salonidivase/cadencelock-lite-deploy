# CadenceLock (Lite) — Keystroke Rhythm Authenticator

A behavioural-authentication demo built with **Vanilla HTML, CSS and JavaScript** for Script Wars 2026.

## Features
- Enrol a custom 4–32 character passphrase across three samples.
- Capture keydown timing with `performance.now()`.
- Ignore held-key repeats and modifier keys.
- Block paste and drag/drop input.
- Handle Backspace by removing the matching timestamp.
- Store the average inter-key interval profile in `localStorage`.
- Verify with configurable allowed timing deviation.
- Normalized rhythm mode (relative pattern) and strict millisecond mode (absolute gaps).
- Expected-versus-actual cadence bars and the last five attempt results.
- Responsive layout and accessible status messages.

## Run locally
1. Download or clone this repository.
2. Open `index.html` in a modern browser, or use VS Code Live Server.
3. Enrol a passphrase three times. After each of the first two successful samples, the typing field clears automatically for the next repetition.
4. Switch to **Verify** and type the same passphrase again.

No build step or JavaScript dependencies are required.

## How the algorithm works
For keydown timestamps `t[0] ... t[n-1]`, the inter-key interval array is:

```js
gap[i] = t[i + 1] - t[i];
```

The three enrollment arrays are averaged position-by-position to create the stored baseline.

In normalized mode, each array is divided by its own mean. This compares the shape of the rhythm while reducing the effect of overall typing speed. In strict millisecond mode, raw intervals are compared.

For each gap, relative error is:

```js
relativeError = Math.abs(actual - expected) / Math.max(expected, 1);
```

The displayed similarity is:

```js
score = Math.max(0, Math.round((1 - mean(relativeErrors)) * 100));
```

The allowed-deviation slider is the maximum mean relative error accepted. For example, an expected gap of 200 ms and an actual gap of 300 ms gives a 50% relative error and a 50% one-gap similarity score. A 35% allowed deviation rejects it; a 50% allowed deviation accepts it.

This is a learning/demo algorithm, not a production biometric security system.

## README questions

### 1. Five letters, two Backspaces, then Shift + a capital letter: how are timestamps kept aligned?

Printable keys are timestamped in the `keydown` handler. Modifier keys such as Shift are ignored because `event.key.length !== 1`. A Backspace at the end removes the last timestamp with `timestamps.pop()`. The `keydown` handler blocks Backspace away from the end and blocks Delete, so edits cannot remove a middle character while popping the last timestamp. The `input` handler then defensively reconciles the timestamp count with the actual text length. Printable typing is append-only, preventing cursor insertion from misaligning the character and timestamp arrays.

For example, after five accepted letters there are five timestamps. Two Backspaces remove the final two timestamps. Holding Shift adds no timestamp; pressing the capital letter adds exactly one timestamp. The final text has four characters and four timestamps.

### 2. Expected gap 200 ms, actual gap 300 ms: what score is produced, and how does tolerance change?

The relative error is `abs(300 - 200) / 200 = 0.5`, or 50%. For this one-gap example, the similarity score is `100 × (1 - 0.5) = 50%`. With 35% allowed deviation, verification is denied. At 50% allowed deviation, it is accepted. The tolerance changes the acceptance threshold, not the calculated similarity score.

## Screenshots / demo
Add screenshots or a short screen recording here after running the project:
- `docs/enrollment.png`
- `docs/verification.png`

## Deployment
Deploy the repository root to GitHub Pages, Netlify, or Vercel. No framework preset or build command is needed.

## Privacy note
The demo stores the passphrase and rhythm profile in browser `localStorage` so the app can verify later. Do not use a real password. This is not secure enough for production authentication.
