import { createHash } from "node:crypto";
import { isAllowedOrigin, json, optionsResponse, withCors } from "@/lib/cors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SDP_CHARS = 256_000;
const MAX_CONTEXT_CHARS = 24_000;
const OPENAI_TIMEOUT_MS = 30_000;
const DEFAULT_REALTIME_MODEL = "gpt-realtime-2";
const DEFAULT_REALTIME_VOICE = "marin";

type PageContext = {
  siteId?: string;
  sessionId?: string;
  preferredLanguage?: string;
  page?: unknown;
  element?: unknown;
  visibleControls?: unknown[];
};

type SessionRequest = {
  sdp?: unknown;
  siteId?: unknown;
  sessionId?: unknown;
  context?: PageContext;
};

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request) {
  if (!isAllowedOrigin(request)) {
    return json({ ok: false, error: "This origin is not allowed to use Saarthi." }, { status: 403 }, request);
  }

  let body: SessionRequest;
  try {
    body = (await request.json()) as SessionRequest;
  } catch {
    return json({ ok: false, error: "Invalid realtime session request." }, { status: 400 }, request);
  }

  if (typeof body.sdp !== "string" || !body.sdp.trim()) {
    return json({ ok: false, error: "Missing WebRTC offer." }, { status: 400 }, request);
  }

  if (body.sdp.length > MAX_SDP_CHARS) {
    return json({ ok: false, error: "WebRTC offer is too large." }, { status: 413 }, request);
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return json({ ok: false, error: "Missing OPENAI_API_KEY." }, { status: 500 }, request);
  }

  const context = compactContext(body.context);
  const contextText = JSON.stringify(context);
  if (contextText.length > MAX_CONTEXT_CHARS) {
    return json({ ok: false, error: "Page context is too large." }, { status: 413 }, request);
  }

  const form = new FormData();
  form.set("sdp", new Blob([body.sdp], { type: "application/sdp" }), "offer.sdp");
  form.set(
    "session",
    new Blob([JSON.stringify(realtimeSessionConfig(context))], {
      type: "application/json",
    }),
    "session.json",
  );

  const response = await fetch("https://api.openai.com/v1/realtime/calls", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "OpenAI-Safety-Identifier": safetyIdentifier(body, request),
    },
    body: form,
    signal: AbortSignal.timeout(OPENAI_TIMEOUT_MS),
  });

  const answer = await response.text();
  if (!response.ok) {
    return json(
      {
        ok: false,
        error: answer || `OpenAI realtime session failed with ${response.status}.`,
      },
      { status: response.status },
      request,
    );
  }

  return new Response(answer, {
    status: response.status,
    headers: withCors({
      "Content-Type": "application/sdp",
      "Cache-Control": "no-store",
    }, request),
  });
}

function realtimeSessionConfig(context: PageContext) {
  return {
    type: "realtime",
    model: process.env.OPENAI_REALTIME_MODEL?.trim() || DEFAULT_REALTIME_MODEL,
    output_modalities: ["audio"],
    tools: [],
    audio: {
      input: {
        turn_detection: {
          type: "semantic_vad",
        },
      },
      output: {
        voice: process.env.OPENAI_REALTIME_VOICE?.trim() || DEFAULT_REALTIME_VOICE,
      },
    },
    instructions: [
      "You are Saarthi, a calm in-page voice guide for websites.",
      "Help the user understand the current page or verbally navigate to the next safe visible step.",
      "Reply in the user's language: English, Hindi, or natural Hinglish.",
      "Do not click, fill forms, submit, purchase, delete, or claim that you changed the page.",
      "Do not mention DOM, selectors, screenshots, JSON, or internal tools.",
      "Keep the spoken answer under 70 words.",
      "",
      "Current page context:",
      JSON.stringify(context, null, 2),
    ].join("\n"),
  };
}

function compactContext(context: PageContext | undefined): PageContext {
  if (!context || typeof context !== "object") {
    return {};
  }

  return {
    siteId: shortText(context.siteId, 80),
    sessionId: shortText(context.sessionId, 120),
    preferredLanguage: shortText(context.preferredLanguage, 24),
    page: context.page ?? null,
    element: context.element ?? null,
    visibleControls: Array.isArray(context.visibleControls)
      ? context.visibleControls.slice(0, 12)
      : [],
  };
}

function shortText(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.slice(0, maxLength) : undefined;
}

function safetyIdentifier(body: SessionRequest, request: Request) {
  const source = [
    typeof body.siteId === "string" ? body.siteId : "site",
    typeof body.sessionId === "string" ? body.sessionId : request.headers.get("x-saarthi-session") || "session",
  ].join(":");

  return createHash("sha256").update(source).digest("hex").slice(0, 64);
}
