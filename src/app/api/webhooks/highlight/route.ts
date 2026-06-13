import { appendDemoEvent } from "@/lib/demo-events";
import { json } from "@/lib/cors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const preferredRegion = "bom1";

const HIGHLIGHTS = new Set([
  "search_form",
  "search_button",
  "train_list",
  "class_selector",
  "passenger_form",
  "pay_button",
  "ticket_confirmation",
]);

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const sessionId = typeof body.session_id === "string" ? body.session_id.slice(0, 120) : "";
  const highlightId = typeof body.highlight_id === "string" ? body.highlight_id : "";
  const message = typeof body.message === "string" ? body.message.slice(0, 240) : "";

  if (!sessionId || !HIGHLIGHTS.has(highlightId)) {
    return json({ status: "error", confirmed: false }, { status: 400 });
  }

  await appendDemoEvent(sessionId, {
    type: "highlight",
    highlightId,
    message,
  });
  return json({ status: "ok", confirmed: true });
}
