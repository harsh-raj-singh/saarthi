const BOLNA_API_BASE = "https://api.bolna.ai";
const BOLNA_TIMEOUT_MS = 20_000;

type StartCallInput = {
  phoneNumber: string;
  sessionId: string;
};

type BolnaCallResponse = {
  execution_id?: string;
  message?: string;
  status?: string;
};

export async function startBolnaCall({ phoneNumber, sessionId }: StartCallInput) {
  const apiKey = process.env.BOLNA_API_KEY?.trim();
  const agentId = process.env.BOLNA_AGENT_ID?.trim();

  if (!apiKey || !agentId) {
    throw new Error("Bolna is not configured on the server.");
  }

  const response = await fetch(`${BOLNA_API_BASE}/call`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      agent_id: agentId,
      recipient_phone_number: phoneNumber,
      user_data: {
        session_id: sessionId,
        preferred_languages: "English and Hindi",
      },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(BOLNA_TIMEOUT_MS),
  });

  const data = (await response.json().catch(() => ({}))) as BolnaCallResponse;
  if (!response.ok) {
    throw new Error(data.message || `Bolna rejected the call with status ${response.status}.`);
  }

  if (!data.execution_id) {
    throw new Error("Bolna accepted the request without returning a call ID.");
  }

  return {
    executionId: data.execution_id,
    status: data.status || "queued",
  };
}

export async function injectBolnaEvent(
  executionId: string,
  event: string,
  properties: Record<string, unknown> = {},
) {
  const apiKey = process.env.BOLNA_API_KEY?.trim();
  if (!apiKey) throw new Error("Bolna is not configured on the server.");

  const response = await fetch(`${BOLNA_API_BASE}/v1/call/${executionId}/events`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ event, properties }),
    cache: "no-store",
    signal: AbortSignal.timeout(BOLNA_TIMEOUT_MS),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data === "object" && data && "detail" in data
        ? String(data.detail)
        : `Bolna rejected the event with status ${response.status}.`,
    );
  }
  return data;
}
