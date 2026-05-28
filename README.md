# 🔐 SecureVault

Bóveda privada compartida para dos personas. Guarda notas, contraseñas, información y archivos de forma segura en Cloudflare.

## Stack

- **Cloudflare Pages** — hosting del frontend
- **Cloudflare Pages Functions** — API backend (Workers)
- **Cloudflare KV** — almacenamiento de notas/contraseñas/metadatos
- **Cloudflare R2** — almacenamiento de archivos e imágenes
- **JWT** — autenticación stateless con HMAC-SHA256

## Características

- 🔐 Login con contraseña compartida
- 📝 Notas con etiquetas
- 🔑 Contraseñas guardadas
- 📁 Archivos e imágenes (hasta 50MB c/u)
- 🔍 Búsqueda en tiempo real
- 📋 Copiar al portapapeles con un clic
- 📱 Responsive (móvil y escritorio)
- 🌙 Tema oscuro

---

## Despliegue paso a paso

### 1. Instalar Wrangler

```bash
npm install -g wrangler
wrangler login
```

### 2. Crear KV Namespace

```bash
wrangler kv:namespace create "VAULT_KV"
wrangler kv:namespace create "VAULT_KV" --preview
```

Copia los IDs que te da y ponlos en `wrangler.toml`:

```toml
[[kv_namespaces]]
binding = "VAULT_KV"
id = "PEGA_TU_ID_AQUI"
preview_id = "PEGA_TU_PREVIEW_ID_AQUI"
```

### 3. Crear R2 Bucket

```bash
wrangler r2 bucket create secure-vault-files
```

### 4. Configurar secretos

```bash
wrangler secret put VAULT_PASSWORD
# Escribe la contraseña que quieras compartir con tu amigo

wrangler secret put JWT_SECRET
# Escribe una cadena aleatoria larga (mínimo 32 caracteres)
# Ejemplo: openssl rand -base64 32
```

### 5. Desplegar

```bash
npm run deploy
```

Cloudflare te dará una URL como `https://secure-vault.pages.dev`

---

## Desarrollo local

```bash
npm install
npm run dev
```

> Nota: Para desarrollo local necesitas configurar los IDs de KV en `wrangler.toml`.

---

## Seguridad

- La contraseña se compara con tiempo constante (previene timing attacks)
- Los tokens JWT expiran en 24 horas
- Los tokens se guardan en `sessionStorage` (se borran al cerrar el navegador)
- Toda la comunicación va por HTTPS (Cloudflare)
- No hay base de datos expuesta — todo en KV/R2 privados

## Estructura del proyecto

```
├── public/
│   ├── index.html      # Frontend SPA
│   ├── style.css       # Estilos
│   └── app.js          # Lógica del cliente
├── functions/
│   ├── _middleware.js  # Validación JWT global
│   └── api/
│       ├── auth.js           # POST /api/auth
│       ├── entries/
│       │   ├── index.js      # GET/POST /api/entries
│       │   └── [id].js       # GET/PUT/DELETE /api/entries/:id
│       └── files/
│           ├── index.js      # GET/POST /api/files
│           └── [id].js       # GET/DELETE /api/files/:id
├── wrangler.toml
└── package.json
```
