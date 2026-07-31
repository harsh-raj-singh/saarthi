# Saarthi

Saarthi is a framework-agnostic voice copilot for websites. A single script
reads a compact semantic snapshot of the visible page, opens a Gemini Live
voice session, and lets the user ask what the page does or where a control is.
The resting interface is a small animated voice orb; answers are spoken rather
than rendered as a transcript.

It is intentionally site-agnostic: there are no hand-authored flows, selectors,
or domain-specific backend routes.

## How it works

1. `public/widget.js` observes visible headings, text, and interactive controls.
2. `POST /api/realtime/session` mints a one-use, constrained Gemini token without exposing the API key.
3. The browser streams microphone and assistant PCM audio over Gemini Live's WebSocket.
4. The model can highlight or focus a visible control. Clicks and text entry
   require explicit confirmation inside the widget.

The snapshot omits input values and URL query strings. Saarthi refuses to fill
password, file, or hidden inputs.

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Set `GEMINI_API_KEY` in `.env.local`, then open `/embed-test`.

## Embed

```html
<script
  src="https://your-saarthi.app/widget.js"
  data-site-id="your-site"
  async
></script>
```

Optional attributes:

- `data-api-base`: API origin when it differs from the script origin
- `data-accent`: widget accent color
- `data-greeting`: initial prompt
- `data-position`: `left` or `right`

Set `SAARTHI_ALLOWED_ORIGINS` to a comma-separated production allowlist.

## Chrome extension

The ready-to-load Manifest V3 extension lives in [`extension/`](extension/).
It is hardcoded to the public Saarthi demo endpoint, so demo users do not need
to configure anything. Provider secrets are deliberately kept on the server;
putting them in a Chrome extension would make them public and trivially
extractable.

See [`extension/README.md`](extension/README.md) for installation, architecture,
API/technology details, safety behavior, and browser limitations.

## Voice providers

Gemini Live is the active browser voice and reasoning path. The long-lived
Google key stays in the Next.js backend; the extension receives only a
single-use token locked to Saarthi's model, prompt, voice, and page tools.

Bolna was also checked against the configured account. Its official Web Call
SDK is currently beta and requires account enablement plus an account-specific
session-mint endpoint. The illustrative public endpoint returns `404`, so it is
not presented as a working provider switch. `BOLNA_API_KEY` and
`BOLNA_AGENT_ID` remain server-only placeholders for when Bolna enables it.

## Routes

- `POST /api/realtime/session` — creates a constrained Gemini Live session token
- `GET /api/health` — minimal health response
