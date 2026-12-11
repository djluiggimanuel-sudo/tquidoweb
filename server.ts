import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { generateVAPIDKeys, sendNotification } from 'web-push';
import type {
  ApproximateLocation,
  AuditLog,
  Batch,
  Bracelet,
  CoAdminInvitation,
  FamilyMember,
  FamilyNotification,
  Profile,
  ScanLog,
  StoredPushSubscription,
  User,
} from './src/types/domain.ts';
import {
  buildPublicProfileProjection,
  getDb,
  sanitizeUserForResponse,
  saveDb,
} from './server/db.ts';
import {
  generateUniquePublicCode,
  hashSecret,
  signSessionToken,
  timingSafeComparePlain,
  verifySecret,
  verifySessionToken,
} from './server/security.ts';

interface AuthenticatedRequest extends Request {
  authUser?: User;
}

const PORT = Number(process.env.PORT) || 3000;
const CONSENT_VERSION = 'v1.0-CO-2026';

// Límite de intentos (rate limiting) por IP en la página pública (Sección 7)
const publicRateMap = new Map<string, { count: number; resetAt: number }>();

function publicRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 60_000;
  const maxRequests = 120;
  const entry = publicRateMap.get(ip);

  if (!entry || now > entry.resetAt) {
    publicRateMap.set(ip, { count: 1, resetAt: now + windowMs });
    next();
    return;
  }

  if (entry.count >= maxRequests) {
    res.status(429).json({
      error: 'Demasiadas consultas en poco tiempo. Espera unos segundos e inténtalo de nuevo.',
    });
    return;
  }

  entry.count += 1;
  next();
}

function extractBearerUser(req: Request): User | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const db = getDb();
  const user = db.users.find((u) => u.id === payload.uid);
  if (!user || user.rol !== payload.rol) return null;
  return user;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const user = extractBearerUser(req);
  if (!user) {
    res.status(401).json({ error: 'Sesión no válida o expirada. Inicia sesión nuevamente.' });
    return;
  }
  if (user.estado === 'bloqueado') {
    res.status(403).json({ error: 'Tu cuenta ha sido bloqueada. Contacta a soporte.' });
    return;
  }
  req.authUser = user;
  next();
}

function requireMaestro(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const user = extractBearerUser(req);
  if (!user) {
    res.status(401).json({ error: 'Acceso denegado: inicia sesión como Administrador Maestro.' });
    return;
  }
  if (user.estado === 'bloqueado') {
    res.status(403).json({ error: 'Cuenta bloqueada.' });
    return;
  }
  if (user.rol !== 'maestro') {
    res.status(403).json({
      error: 'Acceso prohibido: esta sección es exclusiva del rol Administrador Maestro.',
    });
    return;
  }
  req.authUser = user;
  next();
}

function appendAudit(actorId: string, accion: string, entidad: string, detalle: string): AuditLog {
  const db = getDb();
  const entry: AuditLog = {
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    actorId,
    accion,
    entidad,
    detalle,
    fecha: new Date().toISOString(),
  };
  saveDb({
    ...db,
    auditLogs: [entry, ...db.auditLogs],
  });
  return entry;
}

function claimPendingInvitations(userId: string, email: string): void {
  const db = getDb();
  const normalized = email.trim().toLowerCase();
  const matching = db.invitations.filter(
    (inv) => inv.estado === 'pendiente' && inv.invitedEmail.trim().toLowerCase() === normalized
  );
  if (matching.length === 0) return;

  const nextMembers = [...db.familyMembers];
  const nextInvitations = db.invitations.map((inv) => {
    if (inv.estado === 'pendiente' && inv.invitedEmail.trim().toLowerCase() === normalized) {
      const exists = nextMembers.some((m) => m.userId === userId && m.profileId === inv.profileId);
      if (!exists) {
        nextMembers.push({
          id: `fm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          userId,
          profileId: inv.profileId,
          permiso: 'co-administrador',
          fechaAgregado: new Date().toISOString(),
        });
      }
      return { ...inv, estado: 'aceptada' as const };
    }
    return inv;
  });

  saveDb({
    ...db,
    familyMembers: nextMembers,
    invitations: nextInvitations,
  });
}

function summarizeUserAgent(ua: string): string {
  if (/android/i.test(ua)) return 'Celular Android';
  if (/iphone|ipad/i.test(ua)) return 'iPhone / iOS';
  if (/chrome/i.test(ua)) return 'Navegador Chrome';
  if (/safari/i.test(ua)) return 'Navegador Safari';
  return 'Navegador web';
}

function isPublicIpAddress(rawIp: string): boolean {
  const ip = rawIp.trim().replace(/^::ffff:/, '');
  if (!ip || ip.length > 45) return false;
  if (
    ip === '127.0.0.1' ||
    ip === '0.0.0.0' ||
    ip === '::1' ||
    ip === '::' ||
    ip === 'localhost' ||
    ip.startsWith('10.') ||
    ip.startsWith('192.168.') ||
    ip.startsWith('169.254.') ||
    /^fc|^fd|^fe80:/i.test(ip)
  ) {
    return false;
  }
  const v4Match = ip.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4Match) {
    const octets = v4Match.slice(1).map(Number);
    if (octets.some((n) => n < 0 || n > 255)) return false;
    if (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) return false;
    if (octets[0] === 100 && octets[1] >= 64 && octets[1] <= 127) return false;
    return true;
  }
  return /^[0-9a-f:]+$/i.test(ip);
}

function isSafeHttpsExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

interface ReverseGeocodeResult {
  direccion?: string;
  ciudad?: string;
  quotaExceeded: boolean;
}

async function reverseGeocodeCoordinates(
  lat: number,
  lng: number
): Promise<ReverseGeocodeResult> {
  let quotaExceeded = false;
  const mapsApiKey = (
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    ''
  ).trim();

  if (mapsApiKey) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const url = new URL('https://geocode.googleapis.com/v4/geocode/location');
      url.searchParams.set('location.latitude', String(lat));
      url.searchParams.set('location.longitude', String(lng));
      url.searchParams.set('languageCode', 'es');

      const response = await fetch(url.toString(), {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': mapsApiKey,
          'X-Goog-FieldMask': 'results.placeId,results.formattedAddress,results.addressComponents',
          'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
        },
        signal: controller.signal,
      });
      clearTimeout(timer);

      const payload = (await response.json().catch(() => null)) as {
        results?: Array<{
          formattedAddress?: string;
          addressComponents?: Array<{
            longText?: string;
            types?: string[];
          }>;
        }>;
        error?: { status?: string };
      } | null;

      if (response.status === 429 || payload?.error?.status === 'RESOURCE_EXHAUSTED') {
        quotaExceeded = true;
      } else if (response.ok && payload?.results && payload.results.length > 0) {
        const best = payload.results[0];
        const cityComp = best.addressComponents?.find(
          (c) => c.types?.includes('locality') || c.types?.includes('administrative_area_level_2')
        );
        if (best.formattedAddress) {
          return {
            direccion: best.formattedAddress,
            ciudad: cityComp?.longText,
            quotaExceeded: false,
          };
        }
      }
    } catch {
      // Continuar con respaldo Nominatim
    }
  }

  // Respaldo con OpenStreetMap Nominatim si la API principal no devolvió dirección
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const nomUrl = new URL('https://nominatim.openstreetmap.org/reverse');
    nomUrl.searchParams.set('format', 'jsonv2');
    nomUrl.searchParams.set('lat', String(lat));
    nomUrl.searchParams.set('lon', String(lng));
    nomUrl.searchParams.set('accept-language', 'es');

    const res = await fetch(nomUrl.toString(), {
      headers: {
        'User-Agent': 'TQUiDO-App/1.0',
      },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as {
        display_name?: string;
        address?: {
          road?: string;
          house_number?: string;
          neighbourhood?: string;
          suburb?: string;
          city?: string;
          town?: string;
          village?: string;
          state?: string;
          country?: string;
        };
      };
      const addr = data.address;
      const streetPart = [addr?.road, addr?.house_number].filter(Boolean).join(' # ');
      const areaPart = addr?.neighbourhood || addr?.suburb;
      const cityPart = addr?.city || addr?.town || addr?.village;
      const composed = [streetPart, areaPart, cityPart, addr?.state, addr?.country]
        .filter(Boolean)
        .join(', ');
      return {
        direccion: composed || data.display_name || undefined,
        ciudad: cityPart || undefined,
        quotaExceeded,
      };
    }
  } catch {
    // Sin dirección resuelta por red
  }

  return { quotaExceeded };
}

async function resolveClientIpLocation(req: Request): Promise<ApproximateLocation | undefined> {
  const forwarded = String(req.headers['x-forwarded-for'] || '')
    .split(',')[0]
    .trim();
  const rawIp = forwarded || req.ip || req.socket.remoteAddress || '';
  const cleanIp = rawIp.replace(/^::ffff:/, '').trim();
  if (!isPublicIpAddress(cleanIp)) {
    return undefined;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(`https://ipapi.co/${encodeURIComponent(cleanIp)}/json/`, {
      headers: { 'User-Agent': 'TQUiDO-App/1.0' },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return undefined;
    const geo = (await res.json()) as {
      latitude?: number;
      longitude?: number;
      city?: string;
      region?: string;
      country_name?: string;
      error?: boolean;
    };
    if (
      geo.error ||
      typeof geo.latitude !== 'number' ||
      typeof geo.longitude !== 'number' ||
      !Number.isFinite(geo.latitude) ||
      !Number.isFinite(geo.longitude)
    ) {
      return undefined;
    }
    const zoneLabel = [geo.city, geo.region, geo.country_name].filter(Boolean).join(', ');
    return {
      lat: Number(geo.latitude.toFixed(5)),
      lng: Number(geo.longitude.toFixed(5)),
      precisionMetros: 5000,
      direccion: zoneLabel ? `${zoneLabel} (aproximada por red)` : undefined,
      ciudad: geo.city || undefined,
      fuente: 'red',
    };
  } catch {
    return undefined;
  }
}

function buildScanSummaryMessage(
  profile: Profile,
  loc?: ApproximateLocation
): string {
  const isPet = profile.tipoPerfil === 'mascota';
  const itemLabel = isPet ? 'plaquita' : 'pulsera';
  const addressPart = loc?.direccion
    ? ` en ${loc.direccion}`
    : loc
      ? ` en coordenadas ${loc.lat}, ${loc.lng}`
      : ' (sin ubicación autorizada aún)';

  return profile.modoPerdido
    ? `Alerta Modo Perdido: se escaneó la ${itemLabel} de ${profile.nombreCompleto}${addressPart}.`
    : `Escaneo registrado en la ${itemLabel} de ${profile.nombreCompleto}${addressPart}.`;
}

/**
 * Resuelve estrictamente al único usuario administrador dueño del QR escaneado.
 * Nunca notifica a otros usuarios de la plataforma, cuentas demo ajenas ni al Maestro.
 */
function resolveBraceletOwnerRecipientIds(
  db: ReturnType<typeof getDb>,
  bracelet: Bracelet,
  profile: Profile
): string[] {
  if (bracelet.ownerId) {
    const ownerExists = db.users.some(
      (u) => u.id === bracelet.ownerId && u.rol === 'familia' && u.estado !== 'bloqueado'
    );
    if (ownerExists) {
      return [bracelet.ownerId];
    }
  }

  const primaryMember = db.familyMembers.find(
    (m) => m.profileId === profile.id && m.permiso === 'propietario'
  );
  if (primaryMember) {
    const memberActive = db.users.some(
      (u) => u.id === primaryMember.userId && u.rol === 'familia' && u.estado !== 'bloqueado'
    );
    if (memberActive) {
      return [primaryMember.userId];
    }
  }

  return [];
}

function getOrCreateVapidKeys(): { publicKey: string; privateKey: string; subject: string } {
  const envPublic = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const envPrivate = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const rawSubject = (process.env.VAPID_SUBJECT || '').trim();
  const subject =
    rawSubject.startsWith('mailto:') || rawSubject.startsWith('https://')
      ? rawSubject
      : 'mailto:soporte@tquido.co';

  if (envPublic && envPrivate) {
    return { publicKey: envPublic, privateKey: envPrivate, subject };
  }

  const db = getDb();
  if (db.vapidKeys?.publicKey && db.vapidKeys?.privateKey) {
    return {
      publicKey: db.vapidKeys.publicKey,
      privateKey: db.vapidKeys.privateKey,
      subject: db.vapidKeys.subject || subject,
    };
  }

  const generated = generateVAPIDKeys();
  const nextVapid = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject,
  };
  saveDb({
    ...db,
    vapidKeys: nextVapid,
  });
  return nextVapid;
}

async function sendPushToSubscriptions(
  subscriptions: StoredPushSubscription[],
  payload: {
    title: string;
    body: string;
    url: string;
    tag: string;
    modoPerdido?: boolean;
  }
): Promise<{ sentCount: number; failedCount: number; removedExpired: number }> {
  if (subscriptions.length === 0) {
    return { sentCount: 0, failedCount: 0, removedExpired: 0 };
  }

  const vapid = getOrCreateVapidKeys();
  const expiredIds = new Set<string>();
  let sentCount = 0;
  let failedCount = 0;

  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            expirationTime: sub.expirationTime,
            keys: {
              p256dh: sub.keys.p256dh,
              auth: sub.keys.auth,
            },
          },
          JSON.stringify(payload),
          {
            TTL: 300,
            urgency: payload.modoPerdido ? 'high' : 'normal',
            vapidDetails: {
              subject: vapid.subject,
              publicKey: vapid.publicKey,
              privateKey: vapid.privateKey,
            },
          }
        );
        sentCount += 1;
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: unknown }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          expiredIds.add(sub.id);
        } else {
          failedCount += 1;
        }
      }
    })
  );

  if (expiredIds.size > 0) {
    const latestDb = getDb();
    saveDb({
      ...latestDb,
      pushSubscriptions: latestDb.pushSubscriptions.filter((s) => !expiredIds.has(s.id)),
    });
  }

  return { sentCount, failedCount, removedExpired: expiredIds.size };
}

async function dispatchAutomaticScanAlerts(params: {
  bracelet: Bracelet;
  profile: Profile;
  recipients: User[];
  scanLog: ScanLog;
}): Promise<string[]> {
  const channels = new Set<string>(['Panel familiar en vivo']);
  if (params.recipients.some((u) => u.notificationPreferences?.pushEnabled !== false)) {
    channels.add('Aviso en dispositivo');
  }

  const loc = params.scanLog.ubicacionAproximada;
  const isPet = params.profile.tipoPerfil === 'mascota';
  const itemLabel = isPet ? 'plaquita' : 'pulsera';

  // Envío real Web Push (background) únicamente a los dispositivos del usuario administrador dueño del QR
  const db = getDb();
  const pushEnabledUserIds = new Set(
    params.recipients
      .filter((u) => u.notificationPreferences?.pushEnabled !== false)
      .map((u) => u.id)
  );
  const targetSubs = db.pushSubscriptions.filter((s) => pushEnabledUserIds.has(s.userId));
  if (targetSubs.length > 0) {
    const pushTitle = params.profile.modoPerdido
      ? `ALERTA MODO PERDIDO · ${params.profile.nombreCompleto}`
      : `Escaneo QR · ${params.profile.nombreCompleto}`;
    const pushBody = loc?.direccion
      ? `Escaneo de ${itemLabel} en ${loc.direccion}`
      : loc
        ? `Escaneo de ${itemLabel} cerca de ${loc.lat}, ${loc.lng}`
        : `Alguien escaneó la ${itemLabel}. Toca para ver el aviso.`;
    const pushResult = await sendPushToSubscriptions(targetSubs, {
      title: pushTitle,
      body: pushBody,
      url: `/panel/pulsera/${params.bracelet.id}`,
      tag: `tquido_scan_${params.bracelet.id}`,
      modoPerdido: Boolean(params.profile.modoPerdido),
    });
    if (pushResult.sentCount > 0) {
      channels.add(
        `Push móvil (${pushResult.sentCount} ${pushResult.sentCount === 1 ? 'dispositivo' : 'dispositivos'})`
      );
    }
  }
  const formattedDate = new Date(params.scanLog.fechaHora).toLocaleString('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const mapsUrl = loc ? `https://maps.google.com/?q=${loc.lat},${loc.lng}` : '';
  const addressDisplay = loc?.direccion
    ? loc.direccion
    : loc
      ? `${loc.lat}, ${loc.lng}`
      : 'No autorizada por el dispositivo que escaneó';

  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  const fromEmail = (process.env.ALERT_FROM_EMAIL || 'TQUiDO Alertas <onboarding@resend.dev>').trim();

  if (resendApiKey) {
    const emailTargets = Array.from(
      new Set(
        params.recipients
          .map((u) => (u.notificationPreferences?.emailAvisos || u.correo || '').trim())
          .filter((e) => e.includes('@'))
      )
    );
    if (emailTargets.length > 0) {
      try {
        const subjectPrefix = params.profile.modoPerdido
          ? 'URGENTE · Modo perdido · '
          : 'Aviso automático · ';
        const textLines = [
          `Hola,`,
          ``,
          `Se acaba de escanear el código QR TQUiDO de ${params.profile.nombreCompleto}.`,
          `Fecha y hora: ${formattedDate}`,
          `Dirección del escaneo: ${addressDisplay}`,
          mapsUrl ? `Ver en mapa: ${mapsUrl}` : '',
          `Dispositivo: ${params.scanLog.agenteUsuario}`,
          ``,
          `TQUiDO · Te cuido, aunque no esté contigo.`,
        ].filter(Boolean);

        const emailRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromEmail,
            to: emailTargets,
            subject: `${subjectPrefix}Escaneo de ${params.profile.nombreCompleto}`,
            text: textLines.join('\n'),
          }),
        });
        if (emailRes.ok) {
          channels.add(`Correo automático (${emailTargets.join(', ')})`);
        }
      } catch {
        // Silencioso si el proveedor externo falla
      }
    }
  }

  const webhookUrl = (process.env.ALERT_WEBHOOK_URL || '').trim();
  if (webhookUrl && isSafeHttpsExternalUrl(webhookUrl)) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const hookRes = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'tquido.qr.scanned',
          codigoPublico: params.bracelet.codigoPublico,
          profileName: params.profile.nombreCompleto,
          modoPerdido: params.profile.modoPerdido,
          fechaHora: params.scanLog.fechaHora,
          direccion: loc?.direccion || null,
          ciudad: loc?.ciudad || null,
          coordenadas: loc ? { lat: loc.lat, lng: loc.lng, precisionMetros: loc.precisionMetros } : null,
          mapsUrl: mapsUrl || null,
          destinatarios: params.recipients.map((u) => ({
            nombre: u.nombre,
            correo: u.notificationPreferences?.emailAvisos || u.correo,
            whatsapp: u.notificationPreferences?.whatsappAvisos || u.telefono,
          })),
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (hookRes.ok) {
        channels.add('Envío automático por webhook');
      }
    } catch {
      // Silencioso si el webhook no responde
    }
  }

  return Array.from(channels);
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // =========================================================================
  // RUTAS PÚBLICAS (QR sin login, proyección estricta, con rate limiting)
  // =========================================================================

  app.get('/api/public/bracelets/:codigo', publicRateLimiter, (req, res) => {
    const cleanCode = String(req.params.codigo || '').trim();
    const db = getDb();
    const bracelet = db.bracelets.find((b) => b.codigoPublico === cleanCode);

    if (!bracelet) {
      res.json({ status: 'no_encontrada', codigoPublico: cleanCode });
      return;
    }
    if (bracelet.estado === 'sin_activar') {
      res.json({ status: 'sin_activar', codigoPublico: bracelet.codigoPublico });
      return;
    }
    if (bracelet.estado === 'desactivada' || bracelet.estado === 'perdida') {
      res.json({ status: 'desactivada', codigoPublico: bracelet.codigoPublico });
      return;
    }

    const owner = bracelet.ownerId ? db.users.find((u) => u.id === bracelet.ownerId) : null;
    if (owner && owner.estado === 'bloqueado') {
      res.json({ status: 'desactivada', codigoPublico: bracelet.codigoPublico });
      return;
    }

    const profile = db.profiles.find((p) => p.braceletId === bracelet.id);
    if (!profile) {
      res.json({ status: 'desactivada', codigoPublico: bracelet.codigoPublico });
      return;
    }

    res.json({
      status: 'activa',
      codigoPublico: bracelet.codigoPublico,
      profile: buildPublicProfileProjection(profile),
    });
  });

  app.post('/api/public/bracelets/:codigo/scan', publicRateLimiter, async (req, res) => {
    try {
      const cleanCode = String(req.params.codigo || '').trim();
      const db = getDb();
      const bracelet = db.bracelets.find((b) => b.codigoPublico === cleanCode);
      if (!bracelet || bracelet.estado !== 'activa') {
        res.status(404).json({ error: 'Pulsera no activa.' });
        return;
      }
      const profile = db.profiles.find((p) => p.braceletId === bracelet.id);
      if (!profile) {
        res.status(404).json({ error: 'Ficha no encontrada.' });
        return;
      }

      const bodyLoc = req.body?.ubicacionAproximada as ApproximateLocation | undefined;
      let validLoc: ApproximateLocation | undefined;
      let quotaExceeded = false;

      if (
        bodyLoc &&
        typeof bodyLoc.lat === 'number' &&
        typeof bodyLoc.lng === 'number' &&
        Number.isFinite(bodyLoc.lat) &&
        Number.isFinite(bodyLoc.lng) &&
        bodyLoc.lat >= -90 &&
        bodyLoc.lat <= 90 &&
        bodyLoc.lng >= -180 &&
        bodyLoc.lng <= 180
      ) {
        const lat = Number(bodyLoc.lat.toFixed(5));
        const lng = Number(bodyLoc.lng.toFixed(5));
        const geo = await reverseGeocodeCoordinates(lat, lng);
        quotaExceeded = geo.quotaExceeded;
        validLoc = {
          lat,
          lng,
          precisionMetros:
            typeof bodyLoc.precisionMetros === 'number'
              ? Math.round(bodyLoc.precisionMetros)
              : undefined,
          direccion: geo.direccion,
          ciudad: geo.ciudad,
          fuente: 'gps',
        };
      } else {
        validLoc = await resolveClientIpLocation(req);
      }

      const nowIso = new Date().toISOString();
      const newLog: ScanLog = {
        id: `scan_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        braceletId: bracelet.id,
        fechaHora: nowIso,
        ubicacionAproximada: validLoc,
        agenteUsuario: summarizeUserAgent(String(req.headers['user-agent'] || '')),
      };

      const recipientIds = resolveBraceletOwnerRecipientIds(db, bracelet, profile);

      const recipients = db.users.filter((u) => recipientIds.includes(u.id));
      const canalesEnviados = await dispatchAutomaticScanAlerts({
        bracelet,
        profile,
        recipients,
        scanLog: newLog,
      });

      const summaryText = buildScanSummaryMessage(profile, validLoc);
      const newNotifications: FamilyNotification[] = recipientIds.map((uid) => ({
        id: `notif_${Date.now()}_${uid}`,
        userId: uid,
        braceletId: bracelet.id,
        profileName: profile.nombreCompleto,
        fechaHora: nowIso,
        modoPerdido: profile.modoPerdido,
        ubicacionAproximada: validLoc,
        leida: false,
        mensajeResumen: summaryText,
        canalesEnviados,
      }));

      const latestDb = getDb();
      saveDb({
        ...latestDb,
        scanLogs: [newLog, ...latestDb.scanLogs],
        notifications: [...newNotifications, ...latestDb.notifications],
      });

      res.json({ scanLog: newLog, quotaExceeded, canalesEnviados });
    } catch {
      res.status(500).json({ error: 'No pudimos registrar el escaneo en este momento.' });
    }
  });

  app.patch(
    '/api/public/bracelets/:codigo/scan/:scanId/location',
    publicRateLimiter,
    async (req, res) => {
      try {
        const cleanCode = String(req.params.codigo || '').trim();
        const scanId = String(req.params.scanId || '').trim();
        const db = getDb();
        const bracelet = db.bracelets.find((b) => b.codigoPublico === cleanCode);
        if (!bracelet || bracelet.estado !== 'activa') {
          res.status(404).json({ error: 'Pulsera no activa.' });
          return;
        }
        const profile = db.profiles.find((p) => p.braceletId === bracelet.id);
        if (!profile) {
          res.status(404).json({ error: 'Ficha no encontrada.' });
          return;
        }

        const existingLog = db.scanLogs.find(
          (s) => s.id === scanId && s.braceletId === bracelet.id
        );
        if (!existingLog) {
          res.status(404).json({ error: 'Registro de escaneo no encontrado.' });
          return;
        }
        if (Date.now() - new Date(existingLog.fechaHora).getTime() > 10 * 60_000) {
          res.status(400).json({ error: 'La ventana para actualizar la ubicación de este escaneo expiró.' });
          return;
        }

        const bodyLoc = req.body?.ubicacionAproximada as ApproximateLocation | undefined;
        if (
          !bodyLoc ||
          typeof bodyLoc.lat !== 'number' ||
          typeof bodyLoc.lng !== 'number' ||
          !Number.isFinite(bodyLoc.lat) ||
          !Number.isFinite(bodyLoc.lng) ||
          bodyLoc.lat < -90 ||
          bodyLoc.lat > 90 ||
          bodyLoc.lng < -180 ||
          bodyLoc.lng > 180
        ) {
          res.status(400).json({ error: 'Coordenadas inválidas.' });
          return;
        }

        const lat = Number(bodyLoc.lat.toFixed(5));
        const lng = Number(bodyLoc.lng.toFixed(5));
        const geo = await reverseGeocodeCoordinates(lat, lng);
        const enrichedLoc: ApproximateLocation = {
          lat,
          lng,
          precisionMetros:
            typeof bodyLoc.precisionMetros === 'number'
              ? Math.round(bodyLoc.precisionMetros)
              : undefined,
          direccion: geo.direccion,
          ciudad: geo.ciudad,
          fuente: 'gps',
        };

        const updatedLog: ScanLog = {
          ...existingLog,
          ubicacionAproximada: enrichedLoc,
        };

        const recipientIds = resolveBraceletOwnerRecipientIds(db, bracelet, profile);
        const recipients = db.users.filter((u) => recipientIds.includes(u.id));
        const canalesEnviados = await dispatchAutomaticScanAlerts({
          bracelet,
          profile,
          recipients,
          scanLog: updatedLog,
        });
        const summaryText = buildScanSummaryMessage(profile, enrichedLoc);

        const latestDb = getDb();
        saveDb({
          ...latestDb,
          scanLogs: latestDb.scanLogs.map((s) => (s.id === scanId ? updatedLog : s)),
          notifications: latestDb.notifications.map((n) =>
            n.braceletId === bracelet.id && n.fechaHora === existingLog.fechaHora
              ? {
                  ...n,
                  ubicacionAproximada: enrichedLoc,
                  mensajeResumen: summaryText,
                  canalesEnviados,
                  leida: false,
                }
              : n
          ),
        });

        res.json({ scanLog: updatedLog, quotaExceeded: geo.quotaExceeded, canalesEnviados });
      } catch {
        res.status(500).json({ error: 'No pudimos actualizar la dirección del escaneo.' });
      }
    }
  );

  // =========================================================================
  // AUTENTICACIÓN DE FAMILIA
  // =========================================================================

  app.post('/api/auth/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      res.status(400).json({ error: 'Escribe tu correo y contraseña para ingresar.' });
      return;
    }

    const db = getDb();
    const user = db.users.find((u) => u.correo.toLowerCase() === email);
    if (!user) {
      res.status(401).json({ error: 'No encontramos una cuenta con ese correo.' });
      return;
    }
    if (user.rol === 'maestro') {
      res.status(403).json({
        error: 'La cuenta de Administrador Maestro ingresa exclusivamente por el portal maestro.',
      });
      return;
    }
    if (user.estado === 'bloqueado') {
      res.status(403).json({ error: 'Esta cuenta está bloqueada. Contacta a soporte.' });
      return;
    }

    if (user.passwordHash) {
      if (!verifySecret(password, user.passwordHash)) {
        res.status(401).json({ error: 'La contraseña no coincide.' });
        return;
      }
    } else if (password.length < 6) {
      res.status(401).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
      return;
    }

    claimPendingInvitations(user.id, user.correo);
    const token = signSessionToken(user.id, user.rol);
    res.json({ token, user: sanitizeUserForResponse(user) });
  });

  app.post('/api/auth/register', (req, res) => {
    const nombre = String(req.body?.nombre || '').trim();
    const correo = String(req.body?.correo || '').trim().toLowerCase();
    const telefono = String(req.body?.telefono || '').trim();
    const password = String(req.body?.password || '');
    const consentAccepted = Boolean(req.body?.consentAccepted);

    if (nombre.length < 2) {
      res.status(400).json({ error: 'Escribe tu nombre completo.' });
      return;
    }
    if (!correo.includes('@') || !correo.includes('.')) {
      res.status(400).json({ error: 'Ingresa un correo electrónico válido.' });
      return;
    }
    if (telefono.replace(/\D/g, '').length < 10) {
      res.status(400).json({ error: 'Ingresa un celular válido en Colombia (10 dígitos).' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'La contraseña debe tener mínimo 6 caracteres.' });
      return;
    }
    if (!consentAccepted) {
      res.status(400).json({
        error: 'Debes marcar la autorización de tratamiento de datos (Ley 1581).',
      });
      return;
    }

    const db = getDb();
    if (db.users.some((u) => u.correo.toLowerCase() === correo)) {
      res.status(409).json({ error: 'Ya existe una cuenta con ese correo electrónico.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const newUser: User = {
      id: `usr_${Date.now()}`,
      nombre,
      correo,
      telefono,
      rol: 'familia',
      estado: 'activo',
      fechaCreacion: nowIso,
      consentimientoAceptado: { fecha: nowIso, version: CONSENT_VERSION },
      passwordHash: hashSecret(password),
      notificationPreferences: {
        pushEnabled: true,
        emailAvisos: correo,
        whatsappAvisos: telefono,
      },
    };

    saveDb({
      ...db,
      users: [...db.users, newUser],
    });
    claimPendingInvitations(newUser.id, newUser.correo);

    const token = signSessionToken(newUser.id, newUser.rol);
    res.status(201).json({ token, user: sanitizeUserForResponse(newUser) });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: sanitizeUserForResponse(req.authUser!) });
  });

  app.post('/api/auth/password', requireAuth, (req: AuthenticatedRequest, res) => {
    const newPassword = String(req.body?.newPassword || '');
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'La nueva contraseña debe tener mínimo 6 caracteres.' });
      return;
    }
    const db = getDb();
    const hash = hashSecret(newPassword);
    saveDb({
      ...db,
      users: db.users.map((u) => (u.id === req.authUser!.id ? { ...u, passwordHash: hash } : u)),
    });
    res.json({ ok: true });
  });

  app.patch('/api/auth/preferences', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const userId = req.authUser!.id;
    const nombre = String(req.body?.nombre || '').trim();
    const telefono = String(req.body?.telefono || '').trim();
    const emailAvisos = String(req.body?.emailAvisos || '').trim();
    const whatsappAvisos = String(req.body?.whatsappAvisos || '').trim();
    const pushEnabled = Boolean(req.body?.pushEnabled);

    const updatedUsers = db.users.map((u) =>
      u.id === userId
        ? {
            ...u,
            nombre: nombre || u.nombre,
            telefono: telefono || u.telefono,
            notificationPreferences: {
              pushEnabled,
              emailAvisos,
              whatsappAvisos,
            },
          }
        : u
    );
    saveDb({ ...db, users: updatedUsers });
    const updated = updatedUsers.find((u) => u.id === userId)!;
    res.json({ user: sanitizeUserForResponse(updated) });
  });

  app.delete('/api/auth/account', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    if (req.authUser!.rol === 'maestro') {
      res.status(403).json({ error: 'La cuenta maestro no puede eliminarse desde aquí.' });
      return;
    }
    const db = getDb();
    const ownedMemberships = db.familyMembers.filter(
      (m) => m.userId === userId && m.permiso === 'propietario'
    );
    const ownedProfileIds = new Set(ownedMemberships.map((m) => m.profileId));
    const ownedBraceletIds = new Set(
      db.profiles.filter((p) => ownedProfileIds.has(p.id)).map((p) => p.braceletId)
    );

    saveDb({
      ...db,
      users: db.users.filter((u) => u.id !== userId),
      profiles: db.profiles.filter((p) => !ownedProfileIds.has(p.id)),
      bracelets: db.bracelets.map((b) =>
        ownedBraceletIds.has(b.id) ? { ...b, estado: 'desactivada', ownerId: null } : b
      ),
      familyMembers: db.familyMembers.filter(
        (m) => m.userId !== userId && !ownedProfileIds.has(m.profileId)
      ),
      invitations: db.invitations.filter(
        (inv) => inv.invitedByUserId !== userId && !ownedProfileIds.has(inv.profileId)
      ),
      notifications: db.notifications.filter((n) => n.userId !== userId),
      pushSubscriptions: db.pushSubscriptions.filter((s) => s.userId !== userId),
    });

    res.json({ ok: true });
  });

  // =========================================================================
  // NOTIFICACIONES PUSH WEB (VAPID · EXCLUSIVO POR USUARIO ADMINISTRADOR)
  // =========================================================================

  app.get('/api/push/vapid-public-key', (_req, res) => {
    const { publicKey } = getOrCreateVapidKeys();
    res.json({ publicKey });
  });

  app.get('/api/family/push/status', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const userId = req.authUser!.id;
    const userSubs = db.pushSubscriptions.filter((s) => s.userId === userId);
    res.json({ subscribedCount: userSubs.length });
  });

  app.post('/api/family/push/subscribe', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint.trim() : '';
    const expirationTimeRaw = req.body?.expirationTime;
    const expirationTime =
      typeof expirationTimeRaw === 'number' && Number.isFinite(expirationTimeRaw)
        ? expirationTimeRaw
        : null;
    const p256dh = typeof req.body?.keys?.p256dh === 'string' ? req.body.keys.p256dh.trim() : '';
    const auth = typeof req.body?.keys?.auth === 'string' ? req.body.keys.auth.trim() : '';

    if (!endpoint || endpoint.length > 1500 || !isSafeHttpsExternalUrl(endpoint)) {
      res.status(400).json({ error: 'Endpoint de suscripción push inválido.' });
      return;
    }
    if (p256dh.length < 20 || p256dh.length > 256 || auth.length < 12 || auth.length > 128) {
      res.status(400).json({ error: 'Claves criptográficas de suscripción push inválidas.' });
      return;
    }

    const db = getDb();
    const nowIso = new Date().toISOString();
    const existing = db.pushSubscriptions.find(
      (s) => s.endpoint === endpoint && s.userId === userId
    );
    const nextSub: StoredPushSubscription = {
      id: existing?.id || `psub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      userId,
      endpoint,
      expirationTime,
      keys: { p256dh, auth },
      userAgent: summarizeUserAgent(String(req.headers['user-agent'] || '')),
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    // Un mismo endpoint del navegador pertenece únicamente a la sesión que lo vincula actualmente
    const filteredSubs = db.pushSubscriptions.filter((s) => s.endpoint !== endpoint);
    const nextSubs = [nextSub, ...filteredSubs];
    const nextUsers = db.users.map((u) =>
      u.id === userId
        ? {
            ...u,
            notificationPreferences: {
              pushEnabled: true,
              emailAvisos: u.notificationPreferences?.emailAvisos ?? u.correo,
              whatsappAvisos: u.notificationPreferences?.whatsappAvisos ?? u.telefono,
            },
          }
        : u
    );

    saveDb({
      ...db,
      pushSubscriptions: nextSubs,
      users: nextUsers,
    });

    const subscribedCount = nextSubs.filter((s) => s.userId === userId).length;
    res.json({ ok: true, subscribedCount });
  });

  app.delete('/api/family/push/subscribe', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint.trim() : '';
    const db = getDb();

    const nextSubs = endpoint
      ? db.pushSubscriptions.filter((s) => !(s.userId === userId && s.endpoint === endpoint))
      : db.pushSubscriptions.filter((s) => s.userId !== userId);

    const remainingCount = nextSubs.filter((s) => s.userId === userId).length;
    const nextUsers =
      remainingCount === 0
        ? db.users.map((u) =>
            u.id === userId
              ? {
                  ...u,
                  notificationPreferences: {
                    pushEnabled: false,
                    emailAvisos: u.notificationPreferences?.emailAvisos ?? u.correo,
                    whatsappAvisos: u.notificationPreferences?.whatsappAvisos ?? u.telefono,
                  },
                }
              : u
          )
        : db.users;

    saveDb({
      ...db,
      pushSubscriptions: nextSubs,
      users: nextUsers,
    });

    res.json({ ok: true, subscribedCount: remainingCount });
  });

  app.post('/api/family/push/test', requireAuth, async (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const db = getDb();
    const userSubs = db.pushSubscriptions.filter((s) => s.userId === userId);
    if (userSubs.length === 0) {
      res.status(400).json({
        error: 'Primero activa las notificaciones push en este celular o navegador.',
      });
      return;
    }

    const result = await sendPushToSubscriptions(userSubs, {
      title: 'Prueba de alerta TQUiDO',
      body: 'Tu celular quedó conectado. Recibirás avisos inmediatos cuando escaneen tu QR.',
      url: '/panel',
      tag: 'tquido_push_test',
      modoPerdido: false,
    });

    res.json({
      ok: result.sentCount > 0,
      sent: result.sentCount,
      failed: result.failedCount,
      removedExpired: result.removedExpired,
    });
  });

  // =========================================================================
  // RUTAS DEL PANEL FAMILIAR (RBAC POR PROPIETARIO / CO-ADMINISTRADOR)
  // =========================================================================

  app.get('/api/family/bracelets', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const userId = req.authUser!.id;
    const memberships = db.familyMembers.filter((m) => m.userId === userId);
    const items = [];

    for (const m of memberships) {
      const profile = db.profiles.find((p) => p.id === m.profileId);
      if (!profile) continue;
      const bracelet = db.bracelets.find((b) => b.id === profile.braceletId);
      if (!bracelet) continue;
      const logs = db.scanLogs
        .filter((s) => s.braceletId === bracelet.id)
        .sort((a, b) => new Date(b.fechaHora).getTime() - new Date(a.fechaHora).getTime());
      items.push({
        bracelet,
        profile,
        permiso: m.permiso,
        lastScan: logs[0] ?? null,
        scanCount: logs.length,
      });
    }
    const assignedPending = db.bracelets.filter(
      (b) => b.estado === 'sin_activar' && b.ownerId === userId
    );
    res.json({ items, assignedPending });
  });

  app.get('/api/family/unactivated', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const userId = req.authUser!.id;
    const assignedToUser = db.bracelets.filter(
      (b) => b.estado === 'sin_activar' && b.ownerId === userId
    );
    res.json({ bracelets: assignedToUser });
  });

  app.post('/api/family/validate-code', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const clean = String(req.body?.codigoPublico || '').trim();
    if (clean.length < 16) {
      res.json({ ok: false, message: 'El código de la pulsera debe tener al menos 16 caracteres.' });
      return;
    }
    const db = getDb();
    const found = db.bracelets.find((b) => b.codigoPublico === clean);
    if (!found) {
      res.json({ ok: false, message: 'Ese código no corresponde a una pulsera emitida.' });
      return;
    }
    if (found.estado !== 'sin_activar') {
      res.json({ ok: false, message: 'Esta pulsera ya fue activada o se encuentra desactivada.' });
      return;
    }
    if (!found.ownerId) {
      res.json({
        ok: false,
        message: 'Este código QR aún no ha sido asignado a tu cuenta por el administrador.',
      });
      return;
    }
    if (found.ownerId !== userId) {
      res.json({ ok: false, message: 'Este código QR fue asignado a otra cuenta.' });
      return;
    }
    res.json({ ok: true, message: 'Código QR asignado listo para completar ficha.', bracelet: found });
  });

  app.post('/api/family/activate', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const codigoPublico = String(req.body?.codigoPublico || '').trim();
    const profileInput = req.body?.profile as Omit<Profile, 'id' | 'braceletId'> | undefined;

    if (!profileInput || !profileInput.nombreCompleto?.trim()) {
      res.status(400).json({ error: 'Faltan los datos de la ficha para activar la pulsera.' });
      return;
    }

    const db = getDb();
    const targetBracelet = db.bracelets.find((b) => b.codigoPublico === codigoPublico);
    if (!targetBracelet || targetBracelet.estado !== 'sin_activar') {
      res.status(400).json({ error: 'Esta pulsera no está disponible para activación.' });
      return;
    }
    if (!targetBracelet.ownerId) {
      res.status(403).json({
        error: 'Solo el Administrador Maestro puede asignar un código QR a tu cuenta antes de activarlo.',
      });
      return;
    }
    if (targetBracelet.ownerId !== userId) {
      res.status(403).json({ error: 'Este código QR está asignado a otra cuenta.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const newProfileId = `prof_${Date.now()}`;
    const newProfile: Profile = {
      ...profileInput,
      id: newProfileId,
      braceletId: targetBracelet.id,
    };
    const updatedBracelet: Bracelet = {
      ...targetBracelet,
      estado: 'activa',
      ownerId: userId,
      fechaActivacion: nowIso,
    };
    const newMembership: FamilyMember = {
      id: `fm_${Date.now()}`,
      userId,
      profileId: newProfileId,
      permiso: 'propietario',
      fechaAgregado: nowIso,
    };

    saveDb({
      ...db,
      bracelets: db.bracelets.map((b) => (b.id === targetBracelet.id ? updatedBracelet : b)),
      profiles: [...db.profiles, newProfile],
      familyMembers: [...db.familyMembers, newMembership],
    });

    res.status(201).json({ bracelet: updatedBracelet, profile: newProfile });
  });

  app.get('/api/family/bracelets/:braceletId', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const braceletId = String(req.params.braceletId || '');
    const db = getDb();
    const bracelet = db.bracelets.find((b) => b.id === braceletId);
    const profile = bracelet ? db.profiles.find((p) => p.braceletId === bracelet.id) : null;
    if (!bracelet || !profile) {
      res.status(404).json({ error: 'Pulsera no encontrada.' });
      return;
    }
    const myMembership = db.familyMembers.find(
      (m) => m.userId === userId && m.profileId === profile.id
    );
    if (!myMembership) {
      res.status(403).json({ error: 'No tienes permiso para ver esta pulsera.' });
      return;
    }

    const scanLogs = db.scanLogs
      .filter((s) => s.braceletId === bracelet.id)
      .sort((a, b) => new Date(b.fechaHora).getTime() - new Date(a.fechaHora).getTime());

    const coAdmins = db.familyMembers
      .filter((m) => m.profileId === profile.id)
      .map((m) => {
        const u = db.users.find((usr) => usr.id === m.userId);
        return u
          ? {
              membership: m,
              user: { id: u.id, nombre: u.nombre, correo: u.correo, telefono: u.telefono },
            }
          : null;
      })
      .filter((x) => x !== null);

    const invitations = db.invitations.filter(
      (inv) => inv.profileId === profile.id && inv.estado === 'pendiente'
    );

    res.json({
      bracelet,
      profile,
      permiso: myMembership.permiso,
      scanLogs,
      coAdmins,
      invitations,
    });
  });

  app.patch('/api/family/profiles/:profileId', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const profileId = String(req.params.profileId || '');
    const db = getDb();
    const membership = db.familyMembers.find(
      (m) => m.userId === userId && m.profileId === profileId
    );
    if (!membership) {
      res.status(403).json({ error: 'No tienes permiso para editar esta ficha.' });
      return;
    }

    const updates = req.body as Partial<Omit<Profile, 'id' | 'braceletId'>>;
    let updated: Profile | null = null;
    const nextProfiles = db.profiles.map((p) => {
      if (p.id !== profileId) return p;
      updated = { ...p, ...updates, id: p.id, braceletId: p.braceletId };
      return updated;
    });
    if (!updated) {
      res.status(404).json({ error: 'Ficha no encontrada.' });
      return;
    }
    saveDb({ ...db, profiles: nextProfiles });
    res.json({ profile: updated });
  });

  app.post('/api/family/profiles/:profileId/lost-mode', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const profileId = String(req.params.profileId || '');
    const modoPerdido = Boolean(req.body?.modoPerdido);
    const mensajePerdido = String(req.body?.mensajePerdido || '').trim();
    const db = getDb();

    const membership = db.familyMembers.find(
      (m) => m.userId === userId && m.profileId === profileId
    );
    if (!membership) {
      res.status(403).json({ error: 'No tienes permiso sobre esta ficha.' });
      return;
    }

    saveDb({
      ...db,
      profiles: db.profiles.map((p) =>
        p.id === profileId
          ? {
              ...p,
              modoPerdido,
              mensajePerdido:
                mensajePerdido ||
                (modoPerdido
                  ? p.tipoPerfil === 'mascota'
                    ? 'Estoy perdido, por favor llama a mi familia humana'
                    : 'Estoy perdido, por favor llama a mi familia'
                  : p.mensajePerdido),
            }
          : p
      ),
    });
    res.json({ ok: true });
  });

  app.post('/api/family/bracelets/:braceletId/state', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const braceletId = String(req.params.braceletId || '');
    const newState = req.body?.estado === 'desactivada' ? 'desactivada' : 'activa';
    const db = getDb();
    const profile = db.profiles.find((p) => p.braceletId === braceletId);
    if (!profile) {
      res.status(404).json({ error: 'Ficha no encontrada.' });
      return;
    }
    const membership = db.familyMembers.find(
      (m) => m.userId === userId && m.profileId === profile.id
    );
    if (!membership) {
      res.status(403).json({ error: 'No tienes permiso sobre esta pulsera.' });
      return;
    }

    saveDb({
      ...db,
      bracelets: db.bracelets.map((b) =>
        b.id === braceletId ? { ...b, estado: newState } : b
      ),
    });
    res.json({ ok: true });
  });

  app.post('/api/family/bracelets/:braceletId/replace', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const oldBraceletId = String(req.params.braceletId || '');
    const preferredNewCode = String(req.body?.preferredNewCode || '').trim();
    const db = getDb();

    const oldBracelet = db.bracelets.find((b) => b.id === oldBraceletId);
    const profile = db.profiles.find((p) => p.braceletId === oldBraceletId);
    if (!oldBracelet || !profile) {
      res.status(404).json({ error: 'No encontramos la pulsera a reemplazar.' });
      return;
    }
    const membership = db.familyMembers.find(
      (m) => m.userId === userId && m.profileId === profile.id
    );
    if (!membership) {
      res.status(403).json({ error: 'No tienes permiso para reemplazar esta pulsera.' });
      return;
    }

    if (!preferredNewCode) {
      res.status(403).json({
        error:
          'Solo el Administrador Maestro puede asignar un código QR nuevo. Selecciona un QR ya asignado a tu cuenta.',
      });
      return;
    }

    const candidate = db.bracelets.find((b) => b.codigoPublico === preferredNewCode);
    if (!candidate || candidate.estado !== 'sin_activar') {
      res.status(400).json({ error: 'El código seleccionado no está disponible.' });
      return;
    }
    if (candidate.ownerId !== userId) {
      res.status(403).json({
        error: 'Este código QR no ha sido asignado a tu cuenta por el administrador.',
      });
      return;
    }
    const nextCode = candidate.codigoPublico;
    const reusingUnactivatedId = candidate.id;

    const nowIso = new Date().toISOString();
    const newBraceletId = reusingUnactivatedId || `brc_${Date.now()}`;
    const newBracelet: Bracelet = {
      id: newBraceletId,
      codigoPublico: nextCode,
      lote: reusingUnactivatedId ? 'Reemplazo autorizado' : 'Reemplazo directo',
      estado: 'activa',
      ownerId: oldBracelet.ownerId || userId,
      fechaActivacion: nowIso,
    };

    const filteredBracelets = db.bracelets
      .filter((b) => b.id !== reusingUnactivatedId)
      .map((b) =>
        b.id === oldBraceletId
          ? { ...b, estado: 'perdida' as const, reemplazadoPor: undefined, reemplazadaPorCodigo: nextCode }
          : b
      );

    saveDb({
      ...db,
      bracelets: [...filteredBracelets, newBracelet],
      profiles: db.profiles.map((p) =>
        p.id === profile.id ? { ...p, braceletId: newBraceletId } : p
      ),
      scanLogs: db.scanLogs.map((s) =>
        s.braceletId === oldBraceletId ? { ...s, braceletId: newBraceletId } : s
      ),
      notifications: db.notifications.map((n) =>
        n.braceletId === oldBraceletId ? { ...n, braceletId: newBraceletId } : n
      ),
    });

    res.json({ bracelet: newBracelet });
  });

  app.post('/api/family/profiles/:profileId/invite', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const profileId = String(req.params.profileId || '');
    const email = String(req.body?.email || '').trim().toLowerCase();
    const nombreInvitado = String(req.body?.nombreInvitado || '').trim();
    const db = getDb();

    const membership = db.familyMembers.find(
      (m) => m.userId === userId && m.profileId === profileId
    );
    if (!membership || membership.permiso !== 'propietario') {
      res.status(403).json({ error: 'Solo el propietario puede invitar co-administradores.' });
      return;
    }
    if (!email.includes('@') || !email.includes('.') || nombreInvitado.length < 2) {
      res.status(400).json({ error: 'Ingresa un nombre y correo válido para el familiar.' });
      return;
    }

    const profile = db.profiles.find((p) => p.id === profileId);
    if (!profile) {
      res.status(404).json({ error: 'Ficha no encontrada.' });
      return;
    }

    const existingUser = db.users.find((u) => u.correo.toLowerCase() === email && u.rol === 'familia');
    if (existingUser) {
      const already = db.familyMembers.some(
        (m) => m.profileId === profileId && m.userId === existingUser.id
      );
      if (already) {
        res.status(409).json({ error: 'Esta persona ya administra esta pulsera.' });
        return;
      }
    }

    const alreadyInvited = db.invitations.some(
      (inv) =>
        inv.profileId === profileId &&
        inv.invitedEmail.toLowerCase() === email &&
        inv.estado === 'pendiente'
    );
    if (alreadyInvited) {
      res.status(409).json({ error: 'Ya existe una invitación pendiente para ese correo.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const existingCodes = new Set(db.invitations.map((i) => i.codigoInvitacion));
    const invitation: CoAdminInvitation = {
      id: `inv_${Date.now()}`,
      profileId,
      braceletId: profile.braceletId,
      invitedByUserId: userId,
      invitedEmail: email,
      nombreInvitado,
      estado: existingUser ? 'aceptada' : 'pendiente',
      fechaCreacion: nowIso,
      codigoInvitacion: generateUniquePublicCode(existingCodes, 12),
    };

    saveDb({
      ...db,
      invitations: [invitation, ...db.invitations],
      familyMembers: existingUser
        ? [
            ...db.familyMembers,
            {
              id: `fm_${Date.now()}`,
              userId: existingUser.id,
              profileId,
              permiso: 'co-administrador',
              fechaAgregado: nowIso,
            },
          ]
        : db.familyMembers,
    });

    res.json({ invitation, linkedImmediately: Boolean(existingUser) });
  });

  app.delete('/api/family/profiles/:profileId/coadmins/:membershipId', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const profileId = String(req.params.profileId || '');
    const membershipId = String(req.params.membershipId || '');
    const db = getDb();

    const myMembership = db.familyMembers.find(
      (m) => m.userId === userId && m.profileId === profileId
    );
    if (!myMembership || myMembership.permiso !== 'propietario') {
      res.status(403).json({ error: 'Solo el propietario puede quitar co-administradores.' });
      return;
    }
    saveDb({
      ...db,
      familyMembers: db.familyMembers.filter(
        (m) => !(m.id === membershipId && m.permiso === 'co-administrador')
      ),
    });
    res.json({ ok: true });
  });

  app.delete('/api/family/profiles/:profileId/invitations/:invitationId', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const profileId = String(req.params.profileId || '');
    const invitationId = String(req.params.invitationId || '');
    const db = getDb();

    const myMembership = db.familyMembers.find(
      (m) => m.userId === userId && m.profileId === profileId
    );
    if (!myMembership || myMembership.permiso !== 'propietario') {
      res.status(403).json({ error: 'Solo el propietario puede cancelar invitaciones.' });
      return;
    }
    saveDb({
      ...db,
      invitations: db.invitations.filter((inv) => inv.id !== invitationId),
    });
    res.json({ ok: true });
  });

  app.delete('/api/family/profiles/:profileId', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const profileId = String(req.params.profileId || '');
    const db = getDb();

    const myMembership = db.familyMembers.find(
      (m) => m.userId === userId && m.profileId === profileId
    );
    if (!myMembership || myMembership.permiso !== 'propietario') {
      res.status(403).json({ error: 'Solo el propietario principal puede eliminar esta ficha.' });
      return;
    }
    const profile = db.profiles.find((p) => p.id === profileId);
    const braceletId = profile?.braceletId;

    saveDb({
      ...db,
      profiles: db.profiles.filter((p) => p.id !== profileId),
      bracelets: db.bracelets.map((b) =>
        b.id === braceletId ? { ...b, estado: 'desactivada', ownerId: null } : b
      ),
      familyMembers: db.familyMembers.filter((m) => m.profileId !== profileId),
      invitations: db.invitations.filter((inv) => inv.profileId !== profileId),
      notifications: db.notifications.filter((n) => n.braceletId !== braceletId),
    });
    res.json({ ok: true });
  });

  app.get('/api/family/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const notifications = db.notifications
      .filter((n) => n.userId === req.authUser!.id)
      .sort((a, b) => new Date(b.fechaHora).getTime() - new Date(a.fechaHora).getTime());
    res.json({ notifications });
  });

  app.post('/api/family/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    saveDb({
      ...db,
      notifications: db.notifications.map((n) =>
        n.userId === req.authUser!.id ? { ...n, leida: true } : n
      ),
    });
    res.json({ ok: true });
  });

  app.post('/api/family/notifications/:notifId/read', requireAuth, (req: AuthenticatedRequest, res) => {
    const notifId = String(req.params.notifId || '');
    const db = getDb();
    saveDb({
      ...db,
      notifications: db.notifications.map((n) =>
        n.userId === req.authUser!.id && n.id === notifId ? { ...n, leida: true } : n
      ),
    });
    res.json({ ok: true });
  });

  // =========================================================================
  // RUTAS DEL ADMINISTRADOR MAESTRO (PROTEGIDAS EN EL BACKEND)
  // =========================================================================

  app.get('/api/maestro/status', (_req, res) => {
    const db = getDb();
    const envPass = (process.env.MASTER_ADMIN_PASSCODE || '').trim();
    const envConfigured = envPass.length > 0;
    const claimed = Boolean(db.maestroPasswordHash);
    res.json({
      maestroEmail: 'maestro@pulseraqr.co',
      envConfigured,
      needsInitialClaim: !envConfigured && !claimed,
    });
  });

  app.post('/api/maestro/claim', (req, res) => {
    const db = getDb();
    const envPass = (process.env.MASTER_ADMIN_PASSCODE || '').trim();
    if (envPass.length > 0 || db.maestroPasswordHash) {
      res.status(403).json({
        error: 'La clave de Administrador Maestro ya fue configurada.',
      });
      return;
    }

    const password = String(req.body?.password || '');
    if (password.length < 8) {
      res.status(400).json({
        error: 'Elige una contraseña de al menos 8 caracteres para proteger el panel maestro.',
      });
      return;
    }

    const maestro = db.users.find((u) => u.rol === 'maestro');
    if (!maestro) {
      res.status(500).json({ error: 'Cuenta maestro no inicializada.' });
      return;
    }

    const hash = hashSecret(password);
    saveDb({
      ...db,
      maestroPasswordHash: hash,
    });
    appendAudit(
      maestro.id,
      'CONFIGURAR_CLAVE_MAESTRO',
      `users/${maestro.id}`,
      'Se configuró la clave inicial del panel de Administrador Maestro.'
    );

    const token = signSessionToken(maestro.id, 'maestro');
    res.status(201).json({ token, user: sanitizeUserForResponse(maestro) });
  });

  app.post('/api/maestro/login', (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const db = getDb();
    const maestro = db.users.find((u) => u.rol === 'maestro');
    if (!maestro || email !== maestro.correo.toLowerCase()) {
      res.status(401).json({ error: 'Credenciales de Administrador Maestro incorrectas.' });
      return;
    }

    const envPass = (process.env.MASTER_ADMIN_PASSCODE || '').trim();
    let valid = false;
    if (envPass.length > 0) {
      valid = timingSafeComparePlain(password, envPass);
    } else if (db.maestroPasswordHash) {
      valid = verifySecret(password, db.maestroPasswordHash);
    } else {
      res.status(403).json({
        error: 'Primero configura la clave inicial del Administrador Maestro.',
      });
      return;
    }

    if (!valid) {
      res.status(401).json({ error: 'Credenciales de Administrador Maestro incorrectas.' });
      return;
    }

    const token = signSessionToken(maestro.id, 'maestro');
    res.json({ token, user: sanitizeUserForResponse(maestro) });
  });

  app.get('/api/maestro/overview', requireMaestro, (_req, res) => {
    const db = getDb();
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    const familyUsers = db.users.filter((u) => u.rol === 'familia');
    const escaneosDelMes = db.scanLogs.filter((s) => {
      const d = new Date(s.fechaHora);
      return d.getFullYear() === currentYear && d.getMonth() === currentMonth;
    }).length;

    const usersView = familyUsers.map((u) => {
      const ownedCount = db.bracelets.filter((b) => b.ownerId === u.id).length;
      const managedCount = db.familyMembers.filter((m) => m.userId === u.id).length;
      return {
        ...sanitizeUserForResponse(u),
        pulserasPropias: ownedCount,
        pulserasAdministradas: managedCount,
      };
    });

    const braceletsView = db.bracelets.map((b) => {
      const owner = b.ownerId ? db.users.find((u) => u.id === b.ownerId) : null;
      const profile = db.profiles.find((p) => p.braceletId === b.id);
      const scans = db.scanLogs.filter((s) => s.braceletId === b.id).length;
      return {
        ...b,
        ownerNombre: owner?.nombre || null,
        ownerCorreo: owner?.correo || null,
        profileId: profile?.id || null,
        personaNombre: profile?.nombreCompleto || null,
        tipoPerfil: profile?.tipoPerfil || 'persona',
        modoPerdido: Boolean(profile?.modoPerdido),
        totalEscaneos: scans,
      };
    });

    const batchesView = [...db.batches]
      .sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime())
      .map((batch) => {
        const batchBracelets = db.bracelets.filter((b) => b.lote === batch.nombre);
        return {
          ...batch,
          creadasEnLote: batchBracelets.length,
          sinActivarEnLote: batchBracelets.filter((b) => b.estado === 'sin_activar').length,
        };
      });

    const auditView = db.auditLogs.map((a) => {
      const actor = db.users.find((u) => u.id === a.actorId);
      return {
        ...a,
        actorNombre: actor?.nombre || 'Maestro',
      };
    });

    res.json({
      metrics: {
        totalUsuarios: familyUsers.length,
        usuariosActivos: familyUsers.filter((u) => u.estado === 'activo').length,
        pulserasActivas: db.bracelets.filter((b) => b.estado === 'activa').length,
        pulserasSinActivar: db.bracelets.filter((b) => b.estado === 'sin_activar').length,
        pulserasBloqueadasOPerdidas: db.bracelets.filter(
          (b) => b.estado === 'desactivada' || b.estado === 'perdida'
        ).length,
        escaneosDelMes,
        totalEscaneos: db.scanLogs.length,
      },
      users: usersView,
      bracelets: braceletsView,
      batches: batchesView,
      auditLogs: auditView,
    });
  });

  app.post('/api/maestro/batches', requireMaestro, (req: AuthenticatedRequest, res) => {
    const nombre = String(req.body?.nombre || '').trim();
    const cantidad = Number(req.body?.cantidad);

    if (nombre.length < 3 || nombre.length > 80) {
      res.status(400).json({ error: 'El nombre del lote debe tener entre 3 y 80 caracteres.' });
      return;
    }
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 200) {
      res.status(400).json({ error: 'La cantidad debe ser un entero entre 1 y 200 pulseras.' });
      return;
    }

    const db = getDb();
    if (db.batches.some((b) => b.nombre.toLowerCase() === nombre.toLowerCase())) {
      res.status(409).json({ error: 'Ya existe un lote con ese nombre. Elige un nombre único.' });
      return;
    }

    const existingCodes = new Set(db.bracelets.map((b) => b.codigoPublico));
    const nowIso = new Date().toISOString();
    const newBatch: Batch = {
      id: `batch_${Date.now()}`,
      nombre,
      cantidad,
      fecha: nowIso,
      creadoPor: req.authUser!.id,
    };

    const newBracelets: Bracelet[] = [];
    for (let i = 0; i < cantidad; i++) {
      const codigoPublico = generateUniquePublicCode(existingCodes, 16);
      newBracelets.push({
        id: `brc_${Date.now()}_${i}_${codigoPublico.slice(0, 4)}`,
        codigoPublico,
        lote: nombre,
        estado: 'sin_activar',
        ownerId: null,
        fechaActivacion: null,
      });
    }

    saveDb({
      ...db,
      batches: [newBatch, ...db.batches],
      bracelets: [...newBracelets, ...db.bracelets],
    });

    appendAudit(
      req.authUser!.id,
      'CREAR_LOTE',
      `batches/${newBatch.id}`,
      `Generó lote "${nombre}" con ${cantidad} códigos QR únicos.`
    );

    res.status(201).json({ batch: newBatch, bracelets: newBracelets });
  });

  app.get('/api/maestro/batches/:batchId/bracelets', requireMaestro, (req, res) => {
    const batchId = String(req.params.batchId || '');
    const db = getDb();
    const batch = db.batches.find((b) => b.id === batchId);
    if (!batch) {
      res.status(404).json({ error: 'Lote no encontrado.' });
      return;
    }
    const bracelets = db.bracelets.filter((b) => b.lote === batch.nombre);
    res.json({ batch, bracelets });
  });

  app.post('/api/maestro/users/:userId/status', requireMaestro, (req: AuthenticatedRequest, res) => {
    const targetUserId = String(req.params.userId || '');
    const nextStatus = req.body?.estado === 'bloqueado' ? 'bloqueado' : 'activo';
    const db = getDb();
    const target = db.users.find((u) => u.id === targetUserId);
    if (!target) {
      res.status(404).json({ error: 'Usuario no encontrado.' });
      return;
    }
    if (target.rol === 'maestro') {
      res.status(403).json({ error: 'No se puede bloquear la cuenta maestro.' });
      return;
    }

    saveDb({
      ...db,
      users: db.users.map((u) => (u.id === targetUserId ? { ...u, estado: nextStatus } : u)),
    });

    appendAudit(
      req.authUser!.id,
      nextStatus === 'bloqueado' ? 'BLOQUEAR_USUARIO' : 'DESBLOQUEAR_USUARIO',
      `users/${targetUserId}`,
      `${nextStatus === 'bloqueado' ? 'Bloqueó' : 'Desbloqueó'} al usuario ${target.nombre} (${target.correo}).`
    );

    res.json({ ok: true });
  });

  app.post('/api/maestro/bracelets/:braceletId/status', requireMaestro, (req: AuthenticatedRequest, res) => {
    const braceletId = String(req.params.braceletId || '');
    const nextState = req.body?.estado === 'desactivada' ? 'desactivada' : 'activa';
    const db = getDb();
    const target = db.bracelets.find((b) => b.id === braceletId);
    if (!target) {
      res.status(404).json({ error: 'Pulsera no encontrada.' });
      return;
    }
    if (nextState === 'activa' && !db.profiles.some((p) => p.braceletId === braceletId)) {
      res.status(400).json({
        error: 'Una pulsera sin ficha activada debe activarse desde el asistente familiar.',
      });
      return;
    }

    saveDb({
      ...db,
      bracelets: db.bracelets.map((b) =>
        b.id === braceletId ? { ...b, estado: nextState } : b
      ),
    });

    appendAudit(
      req.authUser!.id,
      nextState === 'desactivada' ? 'BLOQUEAR_PULSERA' : 'DESBLOQUEAR_PULSERA',
      `bracelets/${braceletId}`,
      `${nextState === 'desactivada' ? 'Bloqueó/desactivó' : 'Desbloqueó/reactivó'} la pulsera ${target.codigoPublico}.`
    );

    res.json({ ok: true });
  });

  app.post('/api/maestro/bracelets/:braceletId/reassign', requireMaestro, (req: AuthenticatedRequest, res) => {
    const braceletId = String(req.params.braceletId || '');
    const newOwnerIdRaw = req.body?.newOwnerId;
    const newOwnerId = typeof newOwnerIdRaw === 'string' && newOwnerIdRaw.trim() ? newOwnerIdRaw.trim() : null;

    const db = getDb();
    const target = db.bracelets.find((b) => b.id === braceletId);
    if (!target) {
      res.status(404).json({ error: 'Pulsera no encontrada.' });
      return;
    }

    let newOwner: User | null = null;
    if (newOwnerId) {
      newOwner = db.users.find((u) => u.id === newOwnerId && u.rol === 'familia') || null;
      if (!newOwner) {
        res.status(404).json({ error: 'El usuario familiar destino no existe.' });
        return;
      }
    }

    const profile = db.profiles.find((p) => p.braceletId === braceletId);
    const ownerChanged = target.ownerId !== (newOwner ? newOwner.id : null);
    let nextMembers = [...db.familyMembers];
    let nextNotifications = [...db.notifications];
    if (profile) {
      // Si cambia el propietario, limpiamos membresías anteriores y notificaciones previas de ese QR
      nextMembers = ownerChanged
        ? nextMembers.filter((m) => m.profileId !== profile.id)
        : nextMembers.filter(
            (m) => !(m.profileId === profile.id && m.permiso === 'propietario')
          );
      if (ownerChanged) {
        nextNotifications = nextNotifications.filter((n) => n.braceletId !== braceletId);
      }
      if (newOwner) {
        nextMembers = nextMembers.filter(
          (m) => !(m.profileId === profile.id && m.userId === newOwner!.id)
        );
        nextMembers.push({
          id: `fm_${Date.now()}`,
          userId: newOwner.id,
          profileId: profile.id,
          permiso: 'propietario',
          fechaAgregado: new Date().toISOString(),
        });
      }
    }

    saveDb({
      ...db,
      bracelets: db.bracelets.map((b) =>
        b.id === braceletId
          ? {
              ...b,
              ownerId: newOwner ? newOwner.id : null,
              fechaActivacion:
                newOwner && b.estado === 'activa' && !b.fechaActivacion
                  ? new Date().toISOString()
                  : b.fechaActivacion,
            }
          : b
      ),
      familyMembers: nextMembers,
      notifications: nextNotifications,
    });

    appendAudit(
      req.authUser!.id,
      'REASIGNAR_PULSERA',
      `bracelets/${braceletId}`,
      newOwner
        ? `Reasignó el QR ${target.codigoPublico} a ${newOwner.nombre} (${newOwner.correo}).`
        : `Quitó el propietario asignado del QR ${target.codigoPublico}.`
    );

    res.json({ ok: true });
  });

  app.post('/api/maestro/bracelets/assign-bulk', requireMaestro, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const rawIds: unknown[] = Array.isArray(req.body?.braceletIds) ? req.body.braceletIds : [];
    const fromBatchName =
      typeof req.body?.fromBatchName === 'string' ? req.body.fromBatchName.trim() : '';
    const takeCount = Number(req.body?.takeCount);

    let targetBracelets: Bracelet[] = [];

    if (rawIds.length > 0) {
      const filteredIds = rawIds
        .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        .map((x) => x.trim());
      const uniqueIds: string[] = Array.from(new Set<string>(filteredIds)).slice(0, 200);
      if (uniqueIds.length === 0) {
        res.status(400).json({ error: 'Selecciona al menos un código QR válido.' });
        return;
      }
      const byId = new Map(db.bracelets.map((b) => [b.id, b]));
      for (const id of uniqueIds) {
        const found = byId.get(id);
        if (!found) {
          res.status(404).json({ error: 'Uno de los códigos QR seleccionados no existe.' });
          return;
        }
        targetBracelets.push(found);
      }
    } else if (fromBatchName) {
      if (!Number.isInteger(takeCount) || takeCount < 1 || takeCount > 200) {
        res.status(400).json({ error: 'La cantidad a asignar debe estar entre 1 y 200.' });
        return;
      }
      const pool = db.bracelets.filter(
        (b) => b.lote === fromBatchName && b.estado === 'sin_activar' && !b.ownerId
      );
      if (pool.length < takeCount) {
        res.status(400).json({
          error: `Solo quedan ${pool.length} QR libres sin asignar en "${fromBatchName}".`,
        });
        return;
      }
      targetBracelets = pool.slice(0, takeCount);
    } else {
      res.status(400).json({ error: 'Selecciona los códigos QR o indica lote y cantidad a asignar.' });
      return;
    }

    const targetUserId =
      typeof req.body?.targetUserId === 'string' && req.body.targetUserId.trim()
        ? req.body.targetUserId.trim()
        : '';
    const newBuyerRaw = req.body?.newBuyer as
      | { nombre?: string; correo?: string; telefono?: string; password?: string }
      | undefined;

    const nowIso = new Date().toISOString();
    let buyer: User | null = null;
    let createdNewBuyer = false;
    let nextUsers = [...db.users];

    if (targetUserId) {
      buyer = db.users.find((u) => u.id === targetUserId && u.rol === 'familia') || null;
      if (!buyer) {
        res.status(404).json({ error: 'El usuario familiar seleccionado no existe.' });
        return;
      }
    } else if (newBuyerRaw) {
      const nombre = String(newBuyerRaw.nombre || '').trim();
      const correo = String(newBuyerRaw.correo || '').trim().toLowerCase();
      const telefono = String(newBuyerRaw.telefono || '').trim();
      const password = String(newBuyerRaw.password || '');

      if (nombre.length < 2) {
        res.status(400).json({ error: 'Escribe el nombre completo del comprador.' });
        return;
      }
      if (!correo.includes('@') || !correo.includes('.')) {
        res.status(400).json({ error: 'Ingresa un correo electrónico válido para el comprador.' });
        return;
      }
      if (telefono.replace(/\D/g, '').length < 10) {
        res.status(400).json({ error: 'Ingresa un celular válido (10 dígitos) para el comprador.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'La contraseña temporal debe tener al menos 6 caracteres.' });
        return;
      }
      if (db.users.some((u) => u.correo.toLowerCase() === correo)) {
        res.status(409).json({
          error: 'Ya existe una cuenta con ese correo. Selecciónala en la lista de usuarios existentes.',
        });
        return;
      }

      buyer = {
        id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        nombre,
        correo,
        telefono,
        rol: 'familia',
        estado: 'activo',
        fechaCreacion: nowIso,
        consentimientoAceptado: { fecha: nowIso, version: CONSENT_VERSION },
        passwordHash: hashSecret(password),
        notificationPreferences: {
          pushEnabled: true,
          emailAvisos: correo,
          whatsappAvisos: telefono,
        },
      };
      nextUsers = [...nextUsers, buyer];
      createdNewBuyer = true;
    } else {
      res.status(400).json({ error: 'Elige un usuario existente o registra un comprador nuevo.' });
      return;
    }

    const activateNow = Boolean(req.body?.activateNow);
    const defaultProfile = req.body?.defaultProfile as
      | { tipoPerfil?: 'persona' | 'mascota'; ciudad?: string; nombreBase?: string }
      | undefined;
    const namesByBraceletId =
      req.body?.namesByBraceletId && typeof req.body.namesByBraceletId === 'object'
        ? (req.body.namesByBraceletId as Record<string, unknown>)
        : {};

    const tipoPerfil = defaultProfile?.tipoPerfil === 'mascota' ? 'mascota' : 'persona';
    const isPet = tipoPerfil === 'mascota';
    const ciudad = String(defaultProfile?.ciudad || '').trim() || 'Colombia';
    const nombreBase = String(defaultProfile?.nombreBase || '').trim();
    const firstName = buyer.nombre.split(' ')[0] || buyer.nombre;
    const phoneDigits = buyer.telefono.replace(/\D/g, '');
    const waDigits = phoneDigits.startsWith('57') ? phoneDigits : `57${phoneDigits}`;

    const targetIdSet = new Set(targetBracelets.map((b) => b.id));
    let nextProfiles = [...db.profiles];
    let nextMembers = [...db.familyMembers];

    const targetIndexMap = new Map<string, number>();
    targetBracelets.forEach((b, idx) => targetIndexMap.set(b.id, idx));

    const nextBracelets = db.bracelets.map((b) => {
      if (!targetIdSet.has(b.id)) return b;
      const existingProfile = nextProfiles.find((p) => p.braceletId === b.id);

      if (existingProfile) {
        nextMembers = nextMembers.filter(
          (m) => !(m.profileId === existingProfile.id && m.permiso === 'propietario')
        );
        nextMembers = nextMembers.filter(
          (m) => !(m.profileId === existingProfile.id && m.userId === buyer!.id)
        );
        nextMembers.push({
          id: `fm_${Date.now()}_${b.id.slice(-4)}`,
          userId: buyer!.id,
          profileId: existingProfile.id,
          permiso: 'propietario',
          fechaAgregado: nowIso,
        });
        return {
          ...b,
          ownerId: buyer!.id,
        };
      }

      if (activateNow && b.estado === 'sin_activar') {
        const idx = targetIndexMap.get(b.id) ?? 0;
        const specificName =
          typeof namesByBraceletId[b.id] === 'string'
            ? String(namesByBraceletId[b.id]).trim()
            : '';
        const fallbackLabel = isPet
          ? targetBracelets.length > 1
            ? `Mascota ${idx + 1} de ${firstName}`
            : `Mascota de ${firstName}`
          : targetBracelets.length > 1
            ? `Integrante ${idx + 1} de ${firstName}`
            : `Familiar de ${firstName}`;
        const resolvedName =
          specificName ||
          (nombreBase
            ? targetBracelets.length > 1
              ? `${nombreBase} #${idx + 1}`
              : nombreBase
            : fallbackLabel);

        const newProfileId = `prof_${Date.now()}_${idx}_${b.codigoPublico.slice(0, 4)}`;
        const newProfile: Profile = {
          id: newProfileId,
          braceletId: b.id,
          tipoPerfil,
          especieMascota: isPet ? 'Perro' : undefined,
          razaColor: undefined,
          nombreCompleto: resolvedName,
          apodo: '',
          avatarPreset: isPet ? 'perro' : 'general',
          fechaNacimiento: '',
          ciudad,
          tipoSangre: '',
          alergias: '',
          medicamentos: '',
          condicionesSeleccionadas: [],
          condicionTextoLibre: '',
          epsSeguro: '',
          instruccionesAyuda: '',
          notasImportantes: '',
          contactos: [
            {
              id: `cnt_${Date.now()}_${idx}`,
              nombre: buyer!.nombre,
              parentesco: isPet ? 'Familia humana' : 'Titular / Familiar',
              telefono: buyer!.telefono,
              whatsapp: waDigits,
              prioridad: 1,
            },
          ],
          direccionResidencia: '',
          numeroDocumento: '',
          informacionAdicional: '',
          visibilidad: {
            nombreCompleto: true,
            apodo: true,
            foto: true,
            especieRaza: true,
            fechaNacimiento: true,
            ciudad: true,
            tipoSangre: true,
            alergias: true,
            medicamentos: false,
            condiciones: true,
            epsSeguro: true,
            instruccionesAyuda: true,
            notasImportantes: true,
            contactos: true,
            direccionResidencia: false,
            numeroDocumento: false,
            informacionAdicional: false,
          },
          modoPerdido: false,
          mensajePerdido: '',
        };
        nextProfiles = [...nextProfiles, newProfile];
        nextMembers = [
          ...nextMembers,
          {
            id: `fm_${Date.now()}_${idx}_${b.codigoPublico.slice(0, 4)}`,
            userId: buyer!.id,
            profileId: newProfileId,
            permiso: 'propietario',
            fechaAgregado: nowIso,
          },
        ];
        return {
          ...b,
          estado: 'activa' as const,
          ownerId: buyer!.id,
          fechaActivacion: nowIso,
        };
      }

      return {
        ...b,
        ownerId: buyer!.id,
      };
    });

    saveDb({
      ...db,
      users: nextUsers,
      bracelets: nextBracelets,
      profiles: nextProfiles,
      familyMembers: nextMembers,
    });

    if (createdNewBuyer) {
      claimPendingInvitations(buyer.id, buyer.correo);
    }

    const assignedCodes = targetBracelets.map((b) => b.codigoPublico);
    appendAudit(
      req.authUser!.id,
      createdNewBuyer ? 'CREAR_COMPRADOR_Y_ASIGNAR' : 'ASIGNAR_QR_MASIVO',
      `users/${buyer.id}`,
      `Asignó ${assignedCodes.length} código(s) QR (${assignedCodes.slice(0, 5).join(', ')}${
        assignedCodes.length > 5 ? '...' : ''
      }) a ${buyer.nombre} (${buyer.correo})${activateNow ? ' con ficha activada al instante' : ' listos para completar ficha'}.`
    );

    res.json({
      ok: true,
      assignedCount: assignedCodes.length,
      assignedCodes,
      buyer: sanitizeUserForResponse(buyer),
      createdNewBuyer,
      activatedNow: activateNow,
    });
  });

  // Asegurar 404 JSON para rutas /api no existentes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Ruta de API no encontrada.' });
  });

  // =========================================================================
  // VITE DEV MIDDLEWARE / PRODUCTION STATIC DIST
  // =========================================================================

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
        hmr: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Pulsera QR servidor activo en http://0.0.0.0:${PORT}`);
  });
}

startServer();
