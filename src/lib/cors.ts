const ALLOWED_METHODS = "GET,POST,OPTIONS";
const ALLOWED_HEADERS = "Content-Type,Authorization,X-Saarthi-Session";

export function allowedOrigins() {
  return (process.env.SAARTHI_ALLOWED_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function corsHeaders(request?: Request): HeadersInit {
  const origins = allowedOrigins();
  const origin = request?.headers.get("origin");
  const allowOrigin = origins.length
    ? origin && origins.includes(origin)
      ? origin
      : "null"
    : "*";

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": ALLOWED_METHODS,
    "Access-Control-Allow-Headers": ALLOWED_HEADERS,
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function withCors(headers?: HeadersInit, request?: Request): HeadersInit {
  return {
    ...corsHeaders(request),
    ...(headers ?? {}),
  };
}

export function json(data: unknown, init: ResponseInit = {}, request?: Request) {
  return Response.json(data, {
    ...init,
    headers: withCors(init.headers, request),
  });
}

export function optionsResponse(request?: Request) {
  return new Response(null, {
    status: 204,
    headers: corsHeaders(request),
  });
}

export function isAllowedOrigin(request: Request) {
  const origins = allowedOrigins();
  if (!origins.length) {
    return true;
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    return true;
  }

  return origins.includes(origin);
}
