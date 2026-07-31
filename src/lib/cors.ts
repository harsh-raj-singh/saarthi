const METHODS = "POST,OPTIONS";
const HEADERS = "Content-Type,X-Saarthi-Session";

function origins() {
  return (process.env.SAARTHI_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

function isExtensionOrigin(origin: string | null) {
  return Boolean(origin && /^chrome-extension:\/\/[a-p]{32}$/.test(origin));
}

function cors(request: Request): HeadersInit {
  const allowed = origins();
  const origin = request?.headers.get("origin");
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": METHODS,
    "Access-Control-Allow-Headers": HEADERS,
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (!allowed.length) headers["Access-Control-Allow-Origin"] = "*";
  else if (origin && (allowed.includes(origin) || isExtensionOrigin(origin))) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

export function isAllowedOrigin(request: Request) {
  const allowed = origins();
  const origin = request.headers.get("origin");
  return !allowed.length || Boolean(origin && (allowed.includes(origin) || isExtensionOrigin(origin)));
}

export function json(request: Request, data: unknown, init: ResponseInit = {}) {
  return Response.json(data, {
    ...init,
    headers: { ...cors(request), ...init.headers },
  });
}

export function withCors(request: Request, headers: HeadersInit = {}) {
  return { ...cors(request), ...headers };
}

export function options(request: Request) {
  return new Response(null, { status: 204, headers: cors(request) });
}
