import { appendDemoEvent, sessionForExecution } from "@/lib/demo-events";
import { json } from "@/lib/cors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const preferredRegion = "bom1";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const executionId = stringField(body, "id") || stringField(body, "execution_id");
  const status = stringField(body, "status") || "updated";
  const sessionId =
    nestedString(body, ["user_data", "session_id"]) ||
    nestedString(body, ["context_details", "recipient_data", "session_id"]) ||
    (executionId ? await sessionForExecution(executionId) : undefined);

  if (sessionId) {
    await appendDemoEvent(sessionId, {
      type: "call_status",
      status,
      message: statusMessage(status),
      transcript: body.transcript,
    });
  }
  return json({ status: "ok" });
}

function stringField(value: Record<string, unknown>, key: string) {
  return typeof value[key] === "string" ? value[key] : undefined;
}

function nestedString(value: Record<string, unknown>, path: string[]) {
  let current: unknown = value;
  for (const key of path) {
    if (!current || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return typeof current === "string" ? current : undefined;
}

function statusMessage(status: string) {
  if (status === "in-progress") return "Saarthi is live on the call.";
  if (status === "ringing") return "Your phone is ringing.";
  if (status === "rescheduled") return "The call was rescheduled because it is outside the allowed calling window.";
  if (status === "completed" || status === "call-disconnected") return "The call has ended.";
  return `Call status: ${status}.`;
}
