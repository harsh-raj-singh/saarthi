import { appendDemoEvent } from "@/lib/demo-events";
import { json } from "@/lib/cors";
import { resolveDate } from "@/lib/date-resolver";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const preferredRegion = "bom1";

const FIELD_IDS = new Set([
  "from-station",
  "to-station",
  "travel-date",
  "passenger-name",
  "passenger-age",
]);

const ACTION_IDS = new Set([
  "search-trains-btn",
  "select-train-rajdhani",
  "select-train-august-kranti",
  "select-train-golden-temple",
  "class-sl",
  "class-3a",
  "class-2a",
  "class-1a",
  "save-passenger-btn",
  "pay-now-btn",
]);

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const params = typeof body.parameters === "object" && body.parameters
    ? (body.parameters as Record<string, unknown>)
    : body;

  const toolName = stringValue(body.tool_name) ||
    stringValue(body.toolName) ||
    stringValue(body.name) ||
    (stringValue(params.field_id) ? "fill_field" : stringValue(params.element_id) ? "click_element" : "");
  const sessionId = (stringValue(params.session_id) || stringValue(body.session_id)).slice(0, 120);

  if (!sessionId) {
    return json({ status: "error", confirmed: false, error: "Missing session_id." }, { status: 400 });
  }

  if (toolName === "fill_field") {
    const fieldId = stringValue(params.field_id);
    const rawValue = stringValue(params.value).slice(0, 120);
    if (!FIELD_IDS.has(fieldId)) {
      return json({ status: "error", confirmed: false, error: "Unknown field_id." }, { status: 400 });
    }
    const value = fieldId === "travel-date" ? resolveDate(rawValue) : rawValue;
    await appendDemoEvent(sessionId, {
      type: "fill_field",
      fieldId,
      value,
      message: `Filled ${fieldId}.`,
    });
    return json({ status: "ok", confirmed: true });
  }

  if (toolName === "click_element") {
    const elementId = stringValue(params.element_id);
    if (!ACTION_IDS.has(elementId)) {
      return json({ status: "error", confirmed: false, error: "Unknown element_id." }, { status: 400 });
    }
    await appendDemoEvent(sessionId, {
      type: "click_element",
      elementId,
      message: `Clicked ${elementId}.`,
    });
    return json({ status: "ok", confirmed: true });
  }

  return json({ status: "error", confirmed: false, error: "Unknown UI action." }, { status: 400 });
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}
