import { readEvents } from "@/lib/demo-events";
import { isAllowedOrigin, json, optionsResponse, withCors } from "@/lib/cors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;
export const preferredRegion = "bom1";

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request) {
  if (!isAllowedOrigin(request)) {
    return json({ ok: false, error: "Origin not allowed." }, { status: 403 }, request);
  }

  const url = new URL(request.url);
  const sessionId = url.searchParams.get("sessionId")?.slice(0, 120);
  const after = Number(url.searchParams.get("after") || 0);
  if (!sessionId) return json({ ok: false, error: "Missing sessionId." }, { status: 400 }, request);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const deadline = Date.now() + 24_000;
      let cursor = after;

      while (Date.now() < deadline) {
        const events = (await readEvents(sessionId)).filter((event) => event.createdAt > cursor);
        for (const event of events) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
          cursor = Math.max(cursor, event.createdAt);
        }
        controller.enqueue(encoder.encode(": heartbeat\n\n"));
        await new Promise((resolve) => setTimeout(resolve, 800));
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: withCors(
      {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
      request,
    ),
  });
}
