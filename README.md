# Pulsera QR — Colombia

Aplicación web y PWA en español para pulseras físicas con código QR de emergencia e identificación familiar. Al escanear la pulsera con la cámara del celular se abre la ficha pública con solo los campos autorizados por la familia, botones grandes de **Llamar** y **WhatsApp**, aviso opcional de ubicación y banner rojo de **Modo perdido**.

---

## 1. Requisitos previos

- **Node.js** 20 o superior (`node -v`)
- **npm** 10 o superior

Instala las dependencias:

```bash
npm install
```

---

## 2. Variables de entorno

Copia `.env.example` a `.env` (nunca subas secretos al repositorio):

```env
PORT=3000
APP_URL="https://tu-dominio.co"
MASTER_ADMIN_PASSCODE=""
SESSION_SECRET=""
```

| Variable | Uso |
| :--- | :--- |
| `PORT` | Puerto HTTP del servidor Express (por defecto `3000`). |
| `APP_URL` | URL pública con HTTPS usada como base de referencia. |
| `MASTER_ADMIN_PASSCODE` | Contraseña inicial opcional para el Administrador Maestro. Si queda vacía, el primer ingreso en `/maestro` permite configurarla de forma segura (se almacena con hash `scrypt` en el backend). |
| `SESSION_SECRET` | Clave secreta HMAC para firmar los tokens de sesión en servidor. Si no se define en desarrollo, el servidor genera un secreto persistente en `.data/`. En producción configúrala como secreto de entorno. |

---

## 3. Cómo ejecutar en desarrollo

```bash
npm run dev
```

Esto inicia Express + Vite en `http://localhost:3000` con la API REST (`/api/*`), el Service Worker de PWA habilitado en desarrollo y datos de ejemplo precargados en `.data/pulseraqr-server.json`.

Verificación de tipos y compilación:

```bash
npm run lint
npm run build
```

---

## 4. Cómo desplegar en producción

1. Compila el frontend optimizado y el Service Worker (`dist/`):

```bash
npm run build
```

2. Inicia el servidor en modo producción:

```bash
NODE_ENV=production npm start
```

> **Plataformas recomendadas:** Cloud Run, Railway, Render o un VPS con Node.js 20+. Configura el comando de build `npm run build`, el comando de arranque `NODE_ENV=production npm start` y el puerto `3000` (o la variable `PORT` asignada por tu proveedor).

---

## 5. Cómo conectar tu dominio propio y HTTPS

Para que los códigos QR apunten a tu dominio real (`https://[DOMINIO]/p/[CODIGO]`) y la PWA sea instalable en celulares:

1. **Registros DNS:** en el panel de tu registrador de dominio (por ejemplo `.co` o `.com`), apunta un registro `A` o `CNAME` hacia la IP o dirección del servicio donde desplegaste la aplicación (por ejemplo Cloud Run Custom Domains, Cloudflare o Railway).
2. **Certificado SSL / HTTPS obligatorio:** activa HTTPS automático (Let's Encrypt / Google-managed SSL). Tanto la instalación como PWA como la geolocalización del navegador (`Avisar a la familia mi ubicación`) y las notificaciones push requieren contexto seguro `https://`.
3. **Configurar `APP_URL`:** actualiza la variable de entorno `APP_URL="https://tudominio.co"`.
4. **Generar lotes QR con tu dominio:** al abrir el **Panel Maestro** (`https://tudominio.co/maestro`), los archivos **PDF** y **CSV** generados toman automáticamente el dominio actual (`window.location.origin`), produciendo enlaces `https://tudominio.co/p/[CODIGO]`.

---

## 6. Datos de ejemplo para probar todos los flujos

- **Familias de ejemplo** (acceso rápido en `/ingresar`):
  - Familia 1: `familia.rodriguez@ejemplo.co` / `Pulsera2026!` (administra a **Abuelo Nando**, **Sofi** en modo perdido y **Mateo** — 3 pulseras en una cuenta).
  - Familia 2: `andres.morales@ejemplo.co` / `Familia2026!`.
- **Pulseras QR de ejemplo**:
  - Activa: `/p/q9Kp3mXv8R2nLz7W` (Abuelo Nando) y `/p/k7Jm2Fs9Wd4Rz8Lp` (Mateo)
  - Modo perdido: `/p/t4Yh8Nb6Vc1Mp5Qx` (Sofi)
  - Sin activar: `/p/v6Cx9Zt3Bn8Hq2Km`
- **Administrador Maestro**: ingresa desde `/maestro` (o desde el enlace en el pie de página).

---

## 7. Cumplimiento legal (Colombia) y arquitectura

- **Ley 1581 de 2012 (Habeas Data):** incluye casilla de autorización expresa no premarcada, registro de fecha/hora/versión del consentimiento, páginas de Política de Tratamiento de Datos y Términos (`/privacidad` y `/terminos`) con bloque editable del Responsable del Tratamiento, y eliminación de fichas individuales o cuenta completa con todos sus datos.
- **Privacidad en la API:** `/api/public/bracelets/:codigo` proyecta únicamente los campos marcados como públicos; dirección, documento y campos ocultos nunca viajan al navegador.
- *Aviso:* la ficha es informativa y no reemplaza atención médica ni es un dispositivo médico. Antes de operar comercialmente, valida los textos legales y el registro ante la SIC con un abogado.
