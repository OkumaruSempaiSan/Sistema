/**
 * GET    /api/files/:id         - download file
 * DELETE /api/files/:id         - delete file
 */

export async function onRequestGet(context) {
  const { params, env } = context;
  const { id } = params;

  const meta = await env.VAULT_KV.get(`file:${id}`, { type: "json" });
  if (!meta) return new Response("Not found", { status: 404 });

  const object = await env.VAULT_R2.get(meta.key);
  if (!object) return new Response("File not found in storage", { status: 404 });

  const headers = new Headers();
  headers.set("Content-Type", meta.type || "application/octet-stream");
  headers.set(
    "Content-Disposition",
    `inline; filename="${encodeURIComponent(meta.name)}"`
  );
  headers.set("Cache-Control", "private, max-age=3600");

  return new Response(object.body, { headers });
}

export async function onRequestDelete(context) {
  const { params, env } = context;
  const { id } = params;

  const meta = await env.VAULT_KV.get(`file:${id}`, { type: "json" });
  if (!meta) return jsonResponse({ error: "Not found" }, 404);

  // Delete from R2 and KV
  await Promise.all([
    env.VAULT_R2.delete(meta.key),
    env.VAULT_KV.delete(`file:${id}`),
  ]);

  return jsonResponse({ success: true });
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
