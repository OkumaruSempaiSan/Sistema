/* ===== STATE ===== */
const state = {
  token: null,
  currentTab: "notes",
  entries: [],
  files: [],
  currentEntryId: null,
  searchQuery: "",
};

/* ===== INIT ===== */
document.addEventListener("DOMContentLoaded", () => {
  // Check for saved token
  const saved = sessionStorage.getItem("vault_token");
  if (saved) {
    state.token = saved;
    showApp();
  }

  // Login form
  document.getElementById("login-form").addEventListener("submit", handleLogin);
  document.getElementById("entry-form").addEventListener("submit", handleSaveEntry);

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeModal();
      closeViewModal();
    }
    if ((e.ctrlKey || e.metaKey) && e.key === "n") {
      e.preventDefault();
      openAddModal();
    }
  });
});

/* ===== AUTH ===== */
async function handleLogin(e) {
  e.preventDefault();
  const password = document.getElementById("password-input").value;
  const btn = document.getElementById("login-btn");
  const errorEl = document.getElementById("login-error");

  btn.disabled = true;
  btn.innerHTML = '<div class="spinner" style="width:20px;height:20px;border-width:2px"></div>';
  errorEl.classList.add("hidden");

  try {
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });

    const data = await res.json();

    if (!res.ok) {
      errorEl.textContent = data.error || "Contraseña incorrecta";
      errorEl.classList.remove("hidden");
      // Shake animation
      document.querySelector(".login-card").style.animation = "none";
      setTimeout(() => {
        document.querySelector(".login-card").style.animation = "";
      }, 10);
      return;
    }

    state.token = data.token;
    sessionStorage.setItem("vault_token", data.token);
    showApp();
  } catch (err) {
    errorEl.textContent = "Error de conexión";
    errorEl.classList.remove("hidden");
  } finally {
    btn.disabled = false;
    btn.innerHTML = "<span>Entrar</span>";
  }
}

function logout() {
  state.token = null;
  sessionStorage.removeItem("vault_token");
  document.getElementById("app-screen").classList.remove("active");
  document.getElementById("login-screen").classList.add("active");
  document.getElementById("password-input").value = "";
}

/* ===== APP INIT ===== */
async function showApp() {
  document.getElementById("login-screen").classList.remove("active");
  document.getElementById("app-screen").classList.add("active");
  await Promise.all([loadEntries(), loadFiles()]);
  renderCurrentTab();
}

/* ===== API HELPERS ===== */
async function apiFetch(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${state.token}`,
      ...(options.headers || {}),
    },
  });

  if (res.status === 401) {
    logout();
    throw new Error("Session expired");
  }

  return res;
}

/* ===== ENTRIES ===== */
async function loadEntries() {
  try {
    const res = await apiFetch("/api/entries");
    if (res.ok) {
      state.entries = await res.json();
    }
  } catch (err) {
    if (err.message !== "Session expired") showToast("Error cargando entradas", "error");
  }
}

async function loadFiles() {
  try {
    const res = await apiFetch("/api/files");
    if (res.ok) {
      state.files = await res.json();
    }
  } catch (err) {
    if (err.message !== "Session expired") showToast("Error cargando archivos", "error");
  }
}

/* ===== TABS ===== */
function switchTab(tab, el) {
  state.currentTab = tab;
  state.searchQuery = "";
  document.getElementById("search-input").value = "";

  // Update nav
  document.querySelectorAll(".nav-item").forEach((n) => n.classList.remove("active"));
  el.classList.add("active");

  // Update content
  document.querySelectorAll(".tab-content").forEach((t) => t.classList.remove("active"));
  document.getElementById(`tab-${tab}`).classList.add("active");

  // Update title
  const titles = { notes: "Notas", passwords: "Contraseñas", files: "Archivos" };
  document.getElementById("page-title").textContent = titles[tab];

  // Show/hide add button
  document.getElementById("add-btn").textContent = tab === "files" ? "☁️ Subir" : "+ Nuevo";

  renderCurrentTab();

  // Close sidebar on mobile
  document.querySelector(".sidebar").classList.remove("open");
}

function renderCurrentTab() {
  if (state.currentTab === "files") {
    renderFiles();
  } else {
    renderEntries(state.currentTab);
  }
}

/* ===== RENDER ENTRIES ===== */
function renderEntries(type) {
  const listEl = document.getElementById(`${type}-list`);
  const emptyEl = document.getElementById(`${type}-empty`);

  let filtered = state.entries.filter((e) => e.type === type || (type === "notes" && e.type === "note"));

  if (state.searchQuery) {
    const q = state.searchQuery.toLowerCase();
    filtered = filtered.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.content.toLowerCase().includes(q) ||
        (e.tags || []).some((t) => t.toLowerCase().includes(q))
    );
  }

  if (filtered.length === 0) {
    listEl.innerHTML = "";
    emptyEl.classList.remove("hidden");
    return;
  }

  emptyEl.classList.add("hidden");

  const typeIcons = { note: "📝", password: "🔑", info: "ℹ️" };

  listEl.innerHTML = filtered
    .map((entry) => {
      const icon = typeIcons[entry.type] || "📝";
      const preview = entry.content.slice(0, 100).replace(/</g, "&lt;");
      const date = formatDate(entry.updatedAt);
      const tags = (entry.tags || [])
        .slice(0, 3)
        .map((t) => `<span class="tag">${escHtml(t)}</span>`)
        .join("");

      return `
        <div class="entry-card" data-type="${entry.type}" onclick="viewEntry('${entry.id}')">
          <div class="entry-card-header">
            <span class="entry-type-badge">${icon}</span>
            <div class="entry-card-actions">
              <button class="btn-icon" title="Editar" onclick="event.stopPropagation(); editEntry('${entry.id}')">✏️</button>
              <button class="btn-icon" title="Eliminar" onclick="event.stopPropagation(); deleteEntry('${entry.id}')">🗑️</button>
            </div>
          </div>
          <h3>${escHtml(entry.title)}</h3>
          <p class="entry-card-preview">${preview}</p>
          <div class="entry-card-footer">
            <div class="entry-tags">${tags}</div>
            <span>${date}</span>
          </div>
        </div>
      `;
    })
    .join("");
}

/* ===== RENDER FILES ===== */
function renderFiles() {
  const listEl = document.getElementById("files-list");
  const emptyEl = document.getElementById("files-empty");

  let filtered = state.files;

  if (state.searchQuery) {
    const q = state.searchQuery.toLowerCase();
    filtered = filtered.filter((f) => f.name.toLowerCase().includes(q));
  }

  if (filtered.length === 0) {
    listEl.innerHTML = "";
    emptyEl.classList.remove("hidden");
    return;
  }

  emptyEl.classList.add("hidden");

  listEl.innerHTML = filtered
    .map((file) => {
      const isImage = file.type.startsWith("image/");
      const icon = getFileIcon(file.type);
      const size = formatSize(file.size);
      const date = formatDate(file.uploadedAt);

      const preview = isImage
        ? `<img src="/api/files/${file.id}" alt="${escHtml(file.name)}" loading="lazy" />`
        : `<span>${icon}</span>`;

      return `
        <div class="file-card">
          <div class="file-preview">${preview}</div>
          <div class="file-name" title="${escHtml(file.name)}">${escHtml(file.name)}</div>
          <div class="file-size">${size} · ${date}</div>
          <div class="file-actions">
            <a href="/api/files/${file.id}" target="_blank" class="btn btn-ghost btn-sm" style="flex:1">
              👁 Ver
            </a>
            <a href="/api/files/${file.id}" download="${escHtml(file.name)}" class="btn btn-ghost btn-sm">
              ⬇
            </a>
            <button class="btn btn-danger btn-sm" onclick="deleteFile('${file.id}')">🗑</button>
          </div>
        </div>
      `;
    })
    .join("");
}

/* ===== SEARCH ===== */
function handleSearch(value) {
  state.searchQuery = value.trim();
  renderCurrentTab();
}

/* ===== ADD/EDIT MODAL ===== */
function openAddModal() {
  if (state.currentTab === "files") {
    document.getElementById("file-input").click();
    return;
  }

  state.currentEntryId = null;
  document.getElementById("modal-title").textContent = "Nueva entrada";
  document.getElementById("entry-id").value = "";
  document.getElementById("entry-title").value = "";
  document.getElementById("entry-content").value = "";
  document.getElementById("entry-tags").value = "";

  // Set type based on current tab
  const typeMap = { notes: "note", passwords: "password" };
  document.getElementById("entry-type").value = typeMap[state.currentTab] || "note";

  document.getElementById("entry-modal").classList.remove("hidden");
  setTimeout(() => document.getElementById("entry-title").focus(), 100);
}

function editEntry(id) {
  const entry = state.entries.find((e) => e.id === id);
  if (!entry) return;

  state.currentEntryId = id;
  document.getElementById("modal-title").textContent = "Editar entrada";
  document.getElementById("entry-id").value = id;
  document.getElementById("entry-title").value = entry.title;
  document.getElementById("entry-content").value = entry.content;
  document.getElementById("entry-type").value = entry.type;
  document.getElementById("entry-tags").value = (entry.tags || []).join(", ");

  document.getElementById("entry-modal").classList.remove("hidden");
  setTimeout(() => document.getElementById("entry-title").focus(), 100);
}

function editCurrentEntry() {
  closeViewModal();
  if (state.currentEntryId) editEntry(state.currentEntryId);
}

async function handleSaveEntry(e) {
  e.preventDefault();
  const btn = document.getElementById("save-btn");
  btn.disabled = true;
  btn.textContent = "Guardando...";

  const id = document.getElementById("entry-id").value;
  const title = document.getElementById("entry-title").value.trim();
  const content = document.getElementById("entry-content").value.trim();
  const type = document.getElementById("entry-type").value;
  const tagsRaw = document.getElementById("entry-tags").value;
  const tags = tagsRaw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  const body = { title, content, type, tags };

  try {
    let res;
    if (id) {
      res = await apiFetch(`/api/entries/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    } else {
      res = await apiFetch("/api/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    }

    if (!res.ok) {
      const err = await res.json();
      showToast(err.error || "Error al guardar", "error");
      return;
    }

    const saved = await res.json();

    if (id) {
      state.entries = state.entries.map((e) => (e.id === id ? saved : e));
      showToast("Entrada actualizada ✓", "success");
    } else {
      state.entries.unshift(saved);
      showToast("Entrada creada ✓", "success");
    }

    closeModal();
    renderCurrentTab();
  } catch (err) {
    if (err.message !== "Session expired") showToast("Error al guardar", "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Guardar";
  }
}

async function deleteEntry(id) {
  if (!confirm("¿Eliminar esta entrada? Esta acción no se puede deshacer.")) return;

  try {
    const res = await apiFetch(`/api/entries/${id}`, { method: "DELETE" });
    if (res.ok) {
      state.entries = state.entries.filter((e) => e.id !== id);
      showToast("Entrada eliminada", "info");
      renderCurrentTab();
    }
  } catch (err) {
    if (err.message !== "Session expired") showToast("Error al eliminar", "error");
  }
}

/* ===== VIEW MODAL ===== */
function viewEntry(id) {
  const entry = state.entries.find((e) => e.id === id);
  if (!entry) return;

  state.currentEntryId = id;
  const typeIcons = { note: "📝", password: "🔑", info: "ℹ️" };
  const typeLabels = { note: "Nota", password: "Contraseña", info: "Información" };

  document.getElementById("view-title").textContent = entry.title;
  document.getElementById("view-meta").innerHTML = `
    <span>${typeIcons[entry.type] || "📝"} ${typeLabels[entry.type] || "Nota"}</span>
    <span>·</span>
    <span>Creado ${formatDate(entry.createdAt)}</span>
    <span>·</span>
    <span>Actualizado ${formatDate(entry.updatedAt)}</span>
  `;

  document.getElementById("view-content").innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
      <pre style="flex:1;white-space:pre-wrap;word-break:break-word;font-family:inherit">${escHtml(entry.content)}</pre>
      <button class="copy-btn" onclick="copyToClipboard('${escAttr(entry.content)}')">📋 Copiar</button>
    </div>
  `;

  const tags = (entry.tags || [])
    .map((t) => `<span class="tag">${escHtml(t)}</span>`)
    .join("");
  document.getElementById("view-tags").innerHTML = tags;

  document.getElementById("view-modal").classList.remove("hidden");
}

/* ===== FILE UPLOAD ===== */
function handleDragOver(e) {
  e.preventDefault();
  document.getElementById("upload-zone").classList.add("drag-over");
}

function handleDragLeave(e) {
  document.getElementById("upload-zone").classList.remove("drag-over");
}

function handleDrop(e) {
  e.preventDefault();
  document.getElementById("upload-zone").classList.remove("drag-over");
  const files = e.dataTransfer.files;
  if (files.length) uploadFiles(files);
}

function handleFileSelect(files) {
  if (files.length) uploadFiles(files);
}

async function uploadFiles(fileList) {
  const files = Array.from(fileList);

  for (const file of files) {
    if (file.size > 50 * 1024 * 1024) {
      showToast(`${file.name}: demasiado grande (máx 50MB)`, "error");
      continue;
    }

    await uploadSingleFile(file);
  }
}

async function uploadSingleFile(file) {
  showLoading(true);

  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("description", "");

    const res = await apiFetch("/api/files", {
      method: "POST",
      body: formData,
    });

    if (!res.ok) {
      const err = await res.json();
      showToast(err.error || `Error subiendo ${file.name}`, "error");
      return;
    }

    const meta = await res.json();
    state.files.unshift(meta);
    showToast(`${file.name} subido ✓`, "success");
    renderFiles();
  } catch (err) {
    if (err.message !== "Session expired") showToast(`Error subiendo ${file.name}`, "error");
  } finally {
    showLoading(false);
    document.getElementById("file-input").value = "";
  }
}

async function deleteFile(id) {
  if (!confirm("¿Eliminar este archivo? Esta acción no se puede deshacer.")) return;

  try {
    const res = await apiFetch(`/api/files/${id}`, { method: "DELETE" });
    if (res.ok) {
      state.files = state.files.filter((f) => f.id !== id);
      showToast("Archivo eliminado", "info");
      renderFiles();
    }
  } catch (err) {
    if (err.message !== "Session expired") showToast("Error al eliminar", "error");
  }
}

/* ===== MODAL HELPERS ===== */
function closeModal() {
  document.getElementById("entry-modal").classList.add("hidden");
}

function closeViewModal() {
  document.getElementById("view-modal").classList.add("hidden");
}

function closeModalOnOverlay(e) {
  if (e.target === e.currentTarget) {
    closeModal();
    closeViewModal();
  }
}

/* ===== SIDEBAR ===== */
function toggleSidebar() {
  document.querySelector(".sidebar").classList.toggle("open");
}

/* ===== UTILITIES ===== */
function togglePassword(inputId, btn) {
  const input = document.getElementById(inputId);
  if (input.type === "password") {
    input.type = "text";
    btn.textContent = "🙈";
  } else {
    input.type = "password";
    btn.textContent = "👁";
  }
}

function copyToClipboard(text) {
  navigator.clipboard
    .writeText(text)
    .then(() => showToast("Copiado al portapapeles ✓", "success"))
    .catch(() => showToast("No se pudo copiar", "error"));
}

function showToast(message, type = "info") {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.className = `toast ${type}`;
  toast.classList.remove("hidden");

  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => {
    toast.classList.add("hidden");
  }, 3000);
}

function showLoading(show) {
  document.getElementById("loading").classList.toggle("hidden", !show);
}

function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  const diff = now - d;

  if (diff < 60000) return "ahora";
  if (diff < 3600000) return `hace ${Math.floor(diff / 60000)}m`;
  if (diff < 86400000) return `hace ${Math.floor(diff / 3600000)}h`;
  if (diff < 604800000) return `hace ${Math.floor(diff / 86400000)}d`;

  return d.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function getFileIcon(mimeType) {
  if (mimeType.startsWith("image/")) return "🖼️";
  if (mimeType.startsWith("video/")) return "🎬";
  if (mimeType.startsWith("audio/")) return "🎵";
  if (mimeType.includes("pdf")) return "📄";
  if (mimeType.includes("zip") || mimeType.includes("rar") || mimeType.includes("7z")) return "🗜️";
  if (mimeType.includes("word") || mimeType.includes("document")) return "📝";
  if (mimeType.includes("sheet") || mimeType.includes("excel")) return "📊";
  if (mimeType.includes("presentation") || mimeType.includes("powerpoint")) return "📊";
  if (mimeType.includes("text")) return "📃";
  return "📎";
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escAttr(str) {
  return String(str)
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/"/g, "&quot;")
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r");
}
