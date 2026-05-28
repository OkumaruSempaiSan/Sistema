/**
 * POST /api/auth
 * Body: { password: string }
 * Returns: { token: string } or 401
 */
export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const { password } = body;

    if (!password) {
      return jsonResponse({ error: "Password required" }, 400);
    }

    const vaultPassword = env.VAULT_PASSWORD;
    if (!vaultPassword) {
      return jsonResponse({ error: "Server not configured" }, 500);
    }

    // Constant-time comparison to prevent timing attacks
    const encoder = new TextEncoder();
    const a = encoder.encode(password);
    const b = encoder.encode(vaultPassword);

    if (a.length !== b.length) {
      return jsonResponse({ error: "Invalid password" }, 401);
    }

    let diff = 0;
    for (let i = 0; i < a.length; i++) {
      diff |= a[i] ^ b[i];
    }

    if (diff !== 0) {
      return jsonResponse({ error: "Invalid password" }, 401);
    }

    // Generate JWT token
    const token = await generateToken(env.JWT_SECRET);

    return jsonResponse({ token, expiresIn: 86400 });
  } catch (err) {
    return jsonResponse({ error: "Bad request" }, 400);
  }
}

async function generateToken(secret) {
  if (!secret) throw new Error("JWT_SECRET not set");

  const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = btoa(
    JSON.stringify({
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 86400, // 24h
    })
  );

  const data = `${header}.${payload}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(data)
  );

  const sig = btoa(String.fromCharCode(...new Uint8Array(signature)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");

  return `${data}.${sig}`;
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
