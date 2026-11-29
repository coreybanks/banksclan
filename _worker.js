// Banksclan Worker
// - Serves static files from GitHub (raw.githubusercontent.com)
// - Proxies /home/* requests to Homarr via www.banksclan.com tunnel
//   www.banksclan.com → CoreysTunnel → Nginx → Homarr

const GITHUB_BASE = "https://raw.githubusercontent.com/coreybanks/banksclan/main";
const HOMARR_PROXY = "https://www.banksclan.com";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".webmanifest": "application/manifest+json",
  ".txt": "text/plain",
};

function getFileExt(filename) {
  const parts = filename.split("/").pop();
  const idx = parts.lastIndexOf(".");
  return idx >= 0 ? parts.substring(idx) : "";
}

async function serveStatic(pathname) {
  const file = pathname === "/" ? "index.html" : pathname;
  const url = `${GITHUB_BASE}${file}`;

  const response = await fetch(url, {
    headers: { "Cache-Control": "no-cache" },
  });

  if (!response.ok) {
    const notFound = await fetch(`${GITHUB_BASE}/404.html`);
    return new Response(await notFound.text(), {
      status: 404,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=300",
      },
    });
  }

  const contentType = MIME_TYPES[getFileExt(file)] || "application/octet-stream";

  return new Response(response.body, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
      "X-Served-By": "banksclan-worker",
    },
  });
}

async function proxyHomarr(request) {
  const url = new URL(request.url);
  const homarrPath = url.pathname.replace(/^\/home/, "") || "/";

  // Route through the existing tunnel (www.banksclan.com → CoreysTunnel → Nginx)
  // Nginx proxies /nginx/proxy/home/* to Homarr
  const target = new URL(
    `${HOMARR_PROXY}/nginx/proxy/home${homarrPath}`
  );
  url.searchParams.forEach((val, key) => {
    target.searchParams.append(key, val);
  });

  const headers = new Headers(request.headers);
  headers.delete("Host");
  headers.delete("CF-Connecting-IP");
  headers.delete("cf-ray");
  headers.set("X-Forwarded-For", request.headers.get("CF-Connecting-IP") || "");
  headers.set("X-Forwarded-Proto", "https");

  try {
    const response = await fetch(target.toString(), {
      method: request.method,
      headers,
      body: ["GET", "HEAD"].includes(request.method) ? null : request.body,
      redirect: "follow",
    });

    const responseHeaders = new Headers(response.headers);
    responseHeaders.set("X-Served-By", "homarr-proxy");
    // Remove headers that cause issues when proxying
    responseHeaders.delete("Content-Security-Policy");
    responseHeaders.delete("Strict-Transport-Security");

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  } catch (err) {
    return new Response("Homarr is currently unavailable.", {
      status: 502,
      headers: { "Content-Type": "text/plain" },
    });
  }
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    // Proxy /home/* to Homarr via existing tunnel
    if (pathname.startsWith("/home")) {
      return proxyHomarr(request);
    }

    // Serve static files for everything else
    return serveStatic(pathname);
  },
};
