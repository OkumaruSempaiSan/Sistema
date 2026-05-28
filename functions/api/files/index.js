/**
 * GET  /api/files   - list all files
 * POST /api/files   - upload a file (multipart/form-data)
 */

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB

export async function onRequestGet(context) {
  const { env } = context;

  try {
    const list = await env.VAULT_KV.list({ prefix: "file:" });
    const files = [];

    for (const key of list.keys) {
      const meta = await env.VAULT_KV.get(key.name, { type: "json" });
      if (meta) files.push(meta);
    }

    files.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
    return jsonResponse(files);
  } catch (err) {
    return jsonResponse({ error: "Failed to list files" }, 500);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const description = formData.get("description") || "";

    if (!file || typeof file === "string") {
      return jsonResponse({ error: "No file provided" }, 400);
    }

    if (file.size > MAX_FILE_SIZE) {
      return jsonResponse({ error: "File too large (max 50MB)" }, 413);
    }

    const id = crypto.randomUUID();
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    const key = `${id}.${ext}`;

    // Upload to R2
    await env.VAULT_R2.put(key, file.stream(), {
      httpMetadata: { contentType: file.type },
      customMetadata: { originalName: file.name },
    });

    // Save metadata to KV
    const meta = {
      id,
      key,
      name: file.name,
      size: file.size,
      type: file.type,
      description: String(description).slice(0, 500),
      uploadedAt: new Date().toISOString(),
    };

    await env.VAULT_KV.put(`file:${id}`, JSON.stringify(meta));

    return jsonResponse(meta, 201);
  } catch (err) {
    console.error(err);
    return jsonResponse({ error: "Upload failed" }, 500);
  }
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}
