import { injectBolnaEvent } from "@/lib/bolna";
import { appendDemoEvent } from "@/lib/demo-events";
import { isAllowedOrigin, json, optionsResponse } from "@/lib/cors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const preferredRegion = "bom1";

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function POST(request: Request) {
  if (!isAllowedOrigin(request)) {
    return json({ ok: false, error: "Origin not allowed." }, { status: 403 }, request);
  }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const executionId = typeof body.executionId === "string" ? body.executionId : "";
  const sessionId = typeof body.sessionId === "string" ? body.sessionId.slice(0, 120) : "";
  const event = typeof body.event === "string" ? body.event : "";
  const properties =
    body.properties && typeof body.properties === "object"
      ? (body.properties as Record<string, unknown>)
      : {};

  if (!executionId || !sessionId || !event) {
    return json({ ok: false, error: "Missing executionId, sessionId, or event." }, { status: 400 }, request);
  }

  try {
    const result = await injectBolnaEvent(executionId, event, properties);
    if (event === "payment_completed") {
      await appendDemoEvent(sessionId, {
        type: "highlight",
        highlightId: "ticket_confirmation",
        message: "Payment confirmed. Your RailSeva ticket is ready.",
      });
    }
    return json({ ok: true, result }, { status: 202 }, request);
  } catch (error) {
    return json(
      { ok: false, error: error instanceof Error ? error.message : "Event injection failed." },
      { status: 502 },
      request,
    );
  }
}
