import type { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

const API_URL = (process.env.BACKEND_API_URL ?? "http://localhost:8080").replace(
  /\/$/,
  "",
);

async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const target = new URL(`${API_URL}/api/v1/${path.join("/")}`);
  request.nextUrl.searchParams.forEach((value, key) => {
    target.searchParams.append(key, value);
  });

  const headers = new Headers();
  for (const name of [
    "authorization",
    "content-type",
    "idempotency-key",
    "x-album-token",
    "x-album-csrf",
    "accept",
    "cookie",
    "x-forwarded-for",
  ]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("x-forwarded-proto", request.nextUrl.protocol.replace(":", ""));

  const hasBody = !["GET", "HEAD"].includes(request.method);
  try {
    const response = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: "manual",
    });
    const responseHeaders = new Headers();
    const contentType = response.headers.get("content-type");
    if (contentType) responseHeaders.set("content-type", contentType);
    const location = response.headers.get("location");
    if (location) responseHeaders.set("location", location);
    const disposition = response.headers.get("content-disposition");
    if (disposition) responseHeaders.set("content-disposition", disposition);
    if (path[0] === "cerimonial" || (path[0] === "admin" && path[1] === "cerimonial")) responseHeaders.set("cache-control", "no-store");
    const setCookie = response.headers.get("set-cookie");
    if (setCookie) responseHeaders.set("set-cookie", setCookie);
    return new Response(response.body, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch {
    return Response.json(
      {
        detail:
          "A conexão com o servidor está indisponível. Verifique se o backend está ativo.",
      },
      { status: 503 },
    );
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
