import { randomUUID } from "node:crypto";
import { startBolnaCall } from "@/lib/bolna";
import { isAllowedOrigin, json, optionsResponse } from "@/lib/cors";
import { appendDemoEvent, rememberExecution } from "@/lib/demo-events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INDIA_PHONE_PATTERN = /^\+91[6-9]\d{9}$/;
const CALL_COOLDOWN_MS = 30_000;
const recentCalls = new Map<string, number>();

type CallRequest = {
  phoneNumber?: unknown;
  consent?: unknown;
  sessionId?: unknown;
};

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request) {
  if (!isAllowedOrigin(request)) {
    return json({ ok: false, error: "This origin is not allowed to place calls." }, { status: 403 }, request);
  }

  let body: CallRequest;
  try {
    body = (await request.json()) as CallRequest;
  } catch {
    return json({ ok: false, error: "Invalid call request." }, { status: 400 }, request);
  }

  const phoneNumber = normalizeIndianPhone(body.phoneNumber);
  if (!phoneNumber) {
    return json(
      { ok: false, error: "Enter a valid Indian mobile number, for example +919876543210." },
      { status: 400 },
      request,
    );
  }

  if (body.consent !== true) {
    return json(
      { ok: false, error: "Please confirm that you consent to receive this automated demo call." },
      { status: 400 },
      request,
    );
  }

  const now = Date.now();
  const lastCallAt = recentCalls.get(phoneNumber) || 0;
  if (now - lastCallAt < CALL_COOLDOWN_MS) {
    return json(
      { ok: false, error: "Please wait 30 seconds before requesting another call." },
      { status: 429 },
      request,
    );
  }

  recentCalls.set(phoneNumber, now);

  try {
    const sessionId = shortSessionId(body.sessionId) || randomUUID();
    const result = await startBolnaCall({
      phoneNumber,
      sessionId,
    });
    await rememberExecution(result.executionId, sessionId);
    await appendDemoEvent(sessionId, {
      type: "call_status",
      status: result.status,
      message: "Call queued. Your phone should ring shortly.",
    });

    return json({ ok: true, ...result, sessionId }, { status: 202 }, request);
  } catch (error) {
    recentCalls.delete(phoneNumber);
    const message = error instanceof Error ? error.message : "The call could not be started.";
    return json({ ok: false, error: message }, { status: 502 }, request);
  }
}

function normalizeIndianPhone(value: unknown) {
  if (typeof value !== "string") {
    return null;
  }

  const compact = value.replace(/[\s()-]/g, "");
  const normalized = compact.startsWith("+91")
    ? compact
    : compact.startsWith("91") && compact.length === 12
      ? `+${compact}`
      : compact.length === 10
        ? `+91${compact}`
        : compact;

  return INDIA_PHONE_PATTERN.test(normalized) ? normalized : null;
}

function shortSessionId(value: unknown) {
  return typeof value === "string" ? value.trim().slice(0, 120) : "";
}
