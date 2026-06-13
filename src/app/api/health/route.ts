import { json, optionsResponse } from "@/lib/cors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET() {
  return json({
    ok: true,
    name: "Saarthi",
    time: new Date().toISOString(),
  });
}
