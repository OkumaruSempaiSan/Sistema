/**
 * GET    /api/entries/:id  - get single entry
 * PUT    /api/entries/:id  - update entry
 * DELETE /api/entries/:id  - delete entry
 */

export async function onRequestGet(context) {
  const { params, env } = context;
  const { id } = params;

  const entry = await env.VAULT_KV.get(`entry:${id}`, { type: "json" });
  if (!entry) return jsonResponse({ error: "Not found" }, 404);

  return jsonResponse(entry);
}

export async function onRequestPut(context) {
  const { request, params, env } = context;
  const { id } = params;

  const existing = await env.VAULT_KV.get(`entry:${id}`, { type: "json" });
  if (!existing) return jsonResponse({ error: "Not found" }, 404);

  try {
    const body = await request.json();
    const updated = {
      ...existing,
      title: body.title ? String(body.title).slice(0, 500) : existing.title,
      content: body.content !== undefined ? body.content : existing.content,
      type: body.type || existing.type,
      tags: Array.isArray(body.tags) ? body.tags.map((t) => String(t).slice(0, 100)) : existing.tags,
      updatedAt: new Date().toISOString(),
    };

    await env.VAULT_KV.put(`entry:${id}`, JSON.stringify(updated));
    return jsonResponse(updated);
  } catch {
    return jsonResponse({ error: "Bad request" }, 400);
  }
}

export async function onRequestDelete(context) {
  const { params, env } = context;
  const { id } = params;

  const existing = await env.VAULT_KV.get(`entry:${id}`);
  if (!existing) return jsonResponse({ error: "Not found" }, 404);

  await env.VAULT_KV.delete(`entry:${id}`);
  return jsonResponse({ success: true });
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
