# Saarthi × RailSeva

A synchronized voice-guided train-booking demo built with Next.js, Bolna, and
Cartesia. Saarthi calls the user, guides the RailSeva booking flow in English or
Hindi, and operates the matching website controls through live webhook events.

## Features

- Bolna graph agent with a seven-node booking flow
- Cartesia `sonic-3` voices: Devansh for English and Imran for Hindi
- Automatic English/Hindi language switching
- Outbound calls through Bolna's default Indian caller pool
- Live `highlight_ui`, `fill_field`, and `click_element` tools over Server-Sent Events
- Voice-driven form filling, train/class selection, and simulated checkout
- Deep railway-themed ticket UI with synchronized booking progress
- Call lifecycle webhook and payment event injection
- Interactive fallback replay that requires no phone call
- Consent, E.164 phone validation, and call cooldown

## Environment

```bash
BOLNA_API_KEY=
BOLNA_AGENT_ID=
PUBLIC_URL=https://your-deployment.example
SAARTHI_TIME_ZONE=Asia/Kolkata
SAARTHI_ALLOWED_ORIGINS=https://your-deployment.example
```

`OPENAI_API_KEY` remains optional for the separate `/embed-test` Realtime widget.

## Development

```bash
npm install
npm run dev
```

Update or create the production Bolna graph agent:

```bash
npm run setup:bolna
```

## Routes

- `POST /api/bolna/call`: queues an outbound call
- `GET /api/events`: streams browser synchronization events
- `POST /api/events/inject`: pushes website events into a live graph call
- `POST /api/webhooks/highlight`: receives `highlight_ui` tool calls
- `POST /api/webhooks/ui-action`: receives `fill_field` and `click_element` tool calls
- `POST /api/webhooks/bolna`: receives call lifecycle updates
- `GET /api/health`: deployment health check

The payment UI is simulated and never collects card details.
