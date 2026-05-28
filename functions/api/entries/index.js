/**
 * GET  /api/entries       - list all entries
 * POST /api/entries       - create new entry
 */

export async function onRequestGet(context) {
  const { env } = context;

  try {
    const list = await env.VAULT_KV.list({ prefix: "entry:" });
    const entries = [];

    for (const key of list.keys) {
      const value = await env.VAULT_KV.get(key.name, { type: "json" });
      if (value) entries.push(value);
    }

    // Sort by createdAt descending
    entries.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return jsonResponse(entries);
  } catch (err) {
    return jsonResponse({ error: "Failed to fetch entries" }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const { title, content, type, tags } = body;

    if (!title || !content) {
      return jsonResponse({ error: "Title and content are required" }, 400);
    }

    const id = crypto.randomUUID();
    const entry = {
      id,
      title: sanitize(title),
      content, // encrypted on client side
      type: type || "note", // note | password | info
      tags: Array.isArray(tags) ? tags.map(sanitize) : [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await env.VAULT_KV.put(`entry:${id}`, JSON.stringify(entry));

    return jsonResponse(entry, 201);
  } catch (err) {
    return jsonResponse({ error: "Failed to create entry" }, 500);
  }
}

function sanitize(str) {
  return String(str).slice(0, 500);
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
