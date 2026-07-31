# Saarthi Chrome extension

A compact Manifest V3 demo that adds Saarthi to the active website only after
the user clicks the extension. The packaged extension contains no API secret.
It is preconfigured to use:

```text
https://saarthi-kappa-flame.vercel.app
```

## Load the demo

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Choose **Load unpacked** and select this `extension` folder.
4. Pin Saarthi, open any normal `https://` website, and click the extension.
5. Press the small waveform orb to start voice. Chrome asks for microphone
   access in a small extension window on the first conversation only.

For a clean demo, open Wikipedia, GitHub, a documentation site, or an online
store. Ask “What does this page do?”, “Where is search?”, or “Show me the main
navigation.” The orb is the entire resting UI; it uses motion for listening,
thinking, and speaking and does not display the assistant transcript.

Chrome does not allow extensions to run on `chrome://` pages, the Chrome Web
Store, or some built-in PDF/new-tab surfaces.

## Technology map

- **Chrome Manifest V3** — packages and installs the extension.
- **`activeTab` + `chrome.scripting`** — injects Saarthi only into the page the
  user explicitly chooses; it does not request permanent access to all sites.
- **Offscreen Document API** — owns microphone capture, audio playback, and the
  live connection while the page assistant stays compact.
- **Gemini Live (`gemini-3.1-flash-live-preview`)** — speech-to-speech reasoning,
  multilingual conversation, page understanding, function calls, and
  voice-activity barge-in so new speech interrupts the current answer.
- **WebSocket + PCM16 audio** — streams 16 kHz microphone audio and plays the
  model's 24 kHz audio response with low latency.
- **Next.js route handler** — mints a one-use Google token constrained to the
  approved model, voice, instructions, and page tools. The Google API key never
  reaches the extension.
- **DOM accessibility semantics** — extracts visible headings, text, labels,
  and controls without website-specific selectors.
- **Shadow DOM** — isolates the 52px voice orb and temporary confirmation chip
  from the host website's CSS.

## Bolna status

The configured Bolna key and agent were verified. Bolna's official
`@bolna/web-call` SDK is still beta and must be enabled by Bolna per account.
Its public backend example deliberately contains an illustrative session-mint
URL; that endpoint returns `404` for this account. Gemini Live is therefore the
working demo path. Do not put the Bolna key in the extension; once Bolna supplies
the enabled mint endpoint, it can be added behind the same server boundary.

## Safety and limitations

- Page values and URL query strings are not sent in the page snapshot.
- Highlight and focus are automatic; click and fill always ask first.
- Password, payment, OTP, file, and hidden inputs are refused.
- Cross-origin iframe contents and canvas-only interfaces are not inspected.
- Gmail and other SPAs are supported for visible controls, but their DOM can
  change at any time; Saarthi rejects stale targets rather than guessing.
- The public demo endpoint has no user authentication and can incur Gemini usage.
  Add quotas and signed client tokens before a public store release.
