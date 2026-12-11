import { ApproximateLocation } from '../types/domain';
import { apiRequest } from './apiClient';

export type PushPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

export interface DevicePushStatus {
  supported: boolean;
  permission: PushPermissionState;
  deviceSubscribed: boolean;
  serverSubscribedCount: number;
  needsIosHomeScreen: boolean;
}

export function isAppleMobileBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

export function isStandalonePWA(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function isPushSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window
  );
}

export function getPushPermissionStatus(): PushPermissionState {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestPushPermission(): Promise<PushPermissionState> {
  if (!isPushSupported()) return 'unsupported';
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return 'denied';
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function getReadyServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    const readyPromise = navigator.serviceWorker.ready;
    const timeoutPromise = new Promise<ServiceWorkerRegistration | null>((resolve) => {
      window.setTimeout(() => resolve(existing ?? null), 3000);
    });
    return await Promise.race([readyPromise, timeoutPromise]);
  } catch {
    return null;
  }
}

export async function hasActiveDevicePushSubscription(): Promise<boolean> {
  if (!isWebPushSupported()) return false;
  const reg = await getReadyServiceWorkerRegistration();
  if (!reg) return false;
  try {
    const sub = await reg.pushManager.getSubscription();
    return Boolean(sub);
  } catch {
    return false;
  }
}

export async function getDevicePushStatus(): Promise<DevicePushStatus> {
  const needsIosHomeScreen = isAppleMobileBrowser() && !isStandalonePWA();
  const permission = getPushPermissionStatus();
  const supported = isWebPushSupported();

  let deviceSubscribed = false;
  if (supported) {
    deviceSubscribed = await hasActiveDevicePushSubscription();
  }

  let serverSubscribedCount = 0;
  try {
    const serverRes = await apiRequest<{ subscribedCount: number }>('/api/family/push/status');
    serverSubscribedCount = serverRes.subscribedCount || 0;
  } catch {
    serverSubscribedCount = 0;
  }

  return {
    supported,
    permission,
    deviceSubscribed,
    serverSubscribedCount,
    needsIosHomeScreen,
  };
}

export async function subscribeDeviceToWebPush(): Promise<{
  ok: boolean;
  permission: PushPermissionState;
  subscribedCount: number;
  message: string;
}> {
  if (isAppleMobileBrowser() && !isStandalonePWA()) {
    return {
      ok: false,
      permission: getPushPermissionStatus(),
      subscribedCount: 0,
      message:
        'En iPhone/iPad primero toca "Compartir → Agregar a pantalla de inicio" en Safari y abre TQUiDO desde ese ícono para activar avisos push.',
    };
  }

  if (!isWebPushSupported()) {
    return {
      ok: false,
      permission: 'unsupported',
      subscribedCount: 0,
      message: 'Este navegador no soporta notificaciones push en segundo plano.',
    };
  }

  const permission = await requestPushPermission();
  if (permission !== 'granted') {
    return {
      ok: false,
      permission,
      subscribedCount: 0,
      message:
        permission === 'denied'
          ? 'Permiso bloqueado en el navegador. Habilita las notificaciones en la configuración del sitio.'
          : 'No se aceptó el permiso de notificaciones.',
    };
  }

  const reg = await getReadyServiceWorkerRegistration();
  if (!reg) {
    return {
      ok: false,
      permission,
      subscribedCount: 0,
      message: 'El servicio de avisos aún está cargando. Recarga la página e inténtalo de nuevo.',
    };
  }

  const { publicKey } = await apiRequest<{ publicKey: string }>('/api/push/vapid-public-key', {
    useAuth: false,
  });

  const applicationServerKey = urlBase64ToUint8Array(publicKey);
  let subscription = await reg.pushManager.getSubscription();

  if (!subscription) {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    });
  } else {
    // Si cambió la llave VAPID en el servidor, regeneramos limpiamente la suscripción
    try {
      const existingKey = subscription.options?.applicationServerKey;
      if (existingKey) {
        const existingBytes = new Uint8Array(existingKey);
        const mismatch =
          existingBytes.length !== applicationServerKey.length ||
          existingBytes.some((b, idx) => b !== applicationServerKey[idx]);
        if (mismatch) {
          await subscription.unsubscribe();
          subscription = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey,
          });
        }
      }
    } catch {
      // Mantener suscripción actual si el navegador no expone comparison
    }
  }

  const subJson = subscription.toJSON();
  if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) {
    throw new Error('No pudimos leer las llaves push del navegador.');
  }

  const res = await apiRequest<{ ok: boolean; subscribedCount: number }>(
    '/api/family/push/subscribe',
    {
      method: 'POST',
      body: {
        endpoint: subJson.endpoint,
        expirationTime: subJson.expirationTime ?? null,
        keys: {
          p256dh: subJson.keys.p256dh,
          auth: subJson.keys.auth,
        },
      },
    }
  );

  return {
    ok: true,
    permission: 'granted',
    subscribedCount: res.subscribedCount,
    message: '¡Listo! Este dispositivo recibirá notificaciones push cuando escaneen tu QR.',
  };
}

export async function syncExistingPushSubscriptionIfGranted(): Promise<boolean> {
  if (!isWebPushSupported() || Notification.permission !== 'granted') {
    return false;
  }
  const reg = await getReadyServiceWorkerRegistration();
  if (!reg) return false;
  try {
    const subscription = await reg.pushManager.getSubscription();
    if (!subscription) return false;
    const subJson = subscription.toJSON();
    if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) {
      return false;
    }
    await apiRequest('/api/family/push/subscribe', {
      method: 'POST',
      body: {
        endpoint: subJson.endpoint,
        expirationTime: subJson.expirationTime ?? null,
        keys: {
          p256dh: subJson.keys.p256dh,
          auth: subJson.keys.auth,
        },
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function unsubscribeDeviceFromWebPush(): Promise<{
  ok: boolean;
  subscribedCount: number;
}> {
  let endpoint: string | undefined;
  if (isWebPushSupported()) {
    const reg = await getReadyServiceWorkerRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      endpoint = sub.endpoint;
      await sub.unsubscribe().catch(() => false);
    }
  }

  const res = await apiRequest<{ ok: boolean; subscribedCount: number }>(
    '/api/family/push/subscribe',
    {
      method: 'DELETE',
      body: endpoint ? { endpoint } : {},
    }
  );
  return { ok: true, subscribedCount: res.subscribedCount || 0 };
}

export async function sendTestWebPush(): Promise<{
  ok: boolean;
  sent: number;
  failed: number;
  removedExpired: number;
}> {
  return apiRequest('/api/family/push/test', {
    method: 'POST',
  });
}

export function sendLocalPushNotification(params: {
  title: string;
  body: string;
  tag?: string;
}): boolean {
  if (!isPushSupported() || Notification.permission !== 'granted') {
    return false;
  }
  try {
    new Notification(params.title, {
      body: params.body,
      tag: params.tag,
    });
    return true;
  } catch {
    return false;
  }
}

export function buildWhatsAppScanShareUrl(params: {
  phone: string;
  personName: string;
  fechaHoraIso: string;
  modoPerdido: boolean;
  ubicacion?: ApproximateLocation;
}): string {
  const cleanPhone = params.phone.replace(/\D/g, '');
  const formattedDate = new Date(params.fechaHoraIso).toLocaleString('es-CO', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
  const base = params.modoPerdido
    ? `Modo perdido TQUiDO: alguien escaneó la pulsera de ${params.personName} el ${formattedDate}.`
    : `Aviso TQUiDO: alguien escaneó la pulsera de ${params.personName} el ${formattedDate}.`;
  const loc = params.ubicacion
    ? `${params.ubicacion.direccion ? ` Dirección: ${params.ubicacion.direccion}.` : ''} Mapa: https://maps.google.com/?q=${params.ubicacion.lat},${params.ubicacion.lng}`
    : ' (Sin ubicación compartida).';
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(base + loc)}`;
}

export function buildMailtoScanAlertUrl(params: {
  email: string;
  personName: string;
  fechaHoraIso: string;
  modoPerdido: boolean;
  ubicacion?: ApproximateLocation;
}): string {
  const formattedDate = new Date(params.fechaHoraIso).toLocaleString('es-CO', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
  const subject = params.modoPerdido
    ? `Modo perdido · Escaneo en pulsera TQUiDO de ${params.personName}`
    : `Aviso TQUiDO · Escaneo en pulsera TQUiDO de ${params.personName}`;
  const locText = params.ubicacion
    ? `${params.ubicacion.direccion ? `Dirección aproximada del escaneo: ${params.ubicacion.direccion}\n` : ''}Ubicación en mapa: https://maps.google.com/?q=${params.ubicacion.lat},${params.ubicacion.lng}`
    : 'Quien escaneó decidió no compartir ubicación.';
  const body = `Hola,\n\nAlguien escaneó la pulsera TQUiDO de ${params.personName} el ${formattedDate}.\n${locText}\n\nTQUiDO · Te cuido, aunque no esté contigo.`;
  return `mailto:${encodeURIComponent(params.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
