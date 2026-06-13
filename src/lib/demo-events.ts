import { getCache } from "@vercel/functions";

export type DemoEvent = {
  id: string;
  type: "call_status" | "highlight" | "fill_field" | "click_element" | "transcript" | "booking";
  createdAt: number;
  highlightId?: string;
  fieldId?: string;
  elementId?: string;
  value?: string;
  message?: string;
  status?: string;
  transcript?: unknown;
};

const TTL_SECONDS = 60 * 60;
const memory = new Map<string, DemoEvent[]>();

export async function appendDemoEvent(sessionId: string, event: Omit<DemoEvent, "id" | "createdAt">) {
  const next: DemoEvent = {
    ...event,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
  };
  const events = [...(await readEvents(sessionId)), next].slice(-60);
  memory.set(sessionId, events);

  try {
    await getCache({ namespace: "saarthi-events" }).set(sessionId, events, {
      ttl: TTL_SECONDS,
      tags: [`session-${sessionId}`],
      name: "railseva-demo-events",
    });
  } catch {
    // Local Next.js runs do not expose Vercel Runtime Cache.
  }

  return next;
}

export async function readEvents(sessionId: string): Promise<DemoEvent[]> {
  try {
    const cached = await getCache({ namespace: "saarthi-events" }).get(sessionId);
    if (Array.isArray(cached)) {
      const events = cached as DemoEvent[];
      memory.set(sessionId, events);
      return events;
    }
  } catch {
    // Fall back to process memory locally.
  }

  return memory.get(sessionId) || [];
}

export async function rememberExecution(executionId: string, sessionId: string) {
  memory.set(`execution:${executionId}`, [{ id: sessionId, type: "booking", createdAt: Date.now() }]);
  try {
    await getCache({ namespace: "saarthi-executions" }).set(executionId, sessionId, {
      ttl: TTL_SECONDS,
      name: "bolna-execution-session",
    });
  } catch {
    // Fall back to process memory locally.
  }
}

export async function sessionForExecution(executionId: string) {
  try {
    const cached = await getCache({ namespace: "saarthi-executions" }).get(executionId);
    if (typeof cached === "string") return cached;
  } catch {
    // Fall back to process memory locally.
  }
  return memory.get(`execution:${executionId}`)?.[0]?.id;
}
