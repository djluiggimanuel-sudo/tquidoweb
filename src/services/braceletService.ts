import type {
  ApproximateLocation,
  Bracelet,
  CoAdminInvitation,
  FamilyMember,
  FamilyNotification,
  Profile,
  PublicBraceletLookupResult,
  PublicProfileData,
  ScanLog,
  User,
} from '../types/domain';
import { apiRequest } from './apiClient';

export function calculateAgeFromBirthDate(birthDateIso: string): number | undefined {
  if (!birthDateIso) return undefined;
  const birth = new Date(`${birthDateIso}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return undefined;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 0 ? age : undefined;
}

export function buildPublicProfileProjection(profile: Profile): PublicProfileData {
  const v = profile.visibilidad;
  const isPet = profile.tipoPerfil === 'mascota';
  const publicData: PublicProfileData = {
    tipoPerfil: profile.tipoPerfil || 'persona',
    contactos: v.contactos
      ? [...profile.contactos].sort((a, b) => a.prioridad - b.prioridad)
      : [],
    modoPerdido: Boolean(profile.modoPerdido),
  };

  if (v.nombreCompleto && profile.nombreCompleto) {
    publicData.nombreCompleto = profile.nombreCompleto;
  }
  if (v.apodo && profile.apodo) {
    publicData.apodo = profile.apodo;
  }
  if (v.foto) {
    publicData.avatarPreset = profile.avatarPreset;
    if (profile.fotoUrl) {
      publicData.fotoUrl = profile.fotoUrl;
    }
  }
  if (isPet && v.especieRaza !== false) {
    if (profile.especieMascota) {
      publicData.especieMascota = profile.especieMascota;
    }
    if (profile.razaColor) {
      publicData.razaColor = profile.razaColor;
    }
  }
  if (v.fechaNacimiento) {
    const edad = calculateAgeFromBirthDate(profile.fechaNacimiento);
    if (edad !== undefined) {
      publicData.edad = edad;
    }
  }
  if (v.ciudad && profile.ciudad) {
    publicData.ciudad = profile.ciudad;
  }
  if (v.tipoSangre && profile.tipoSangre) {
    publicData.tipoSangre = profile.tipoSangre;
  }
  if (v.alergias && profile.alergias) {
    publicData.alergias = profile.alergias;
  }
  if (v.medicamentos && profile.medicamentos) {
    publicData.medicamentos = profile.medicamentos;
  }
  if (v.condiciones) {
    if (profile.condicionesSeleccionadas.length > 0) {
      publicData.condiciones = [...profile.condicionesSeleccionadas];
    }
    if (profile.condicionTextoLibre) {
      publicData.condicionTextoLibre = profile.condicionTextoLibre;
    }
  }
  if (v.epsSeguro && profile.epsSeguro) {
    publicData.epsSeguro = profile.epsSeguro;
  }
  if (v.instruccionesAyuda && profile.instruccionesAyuda) {
    publicData.instruccionesAyuda = profile.instruccionesAyuda;
  }
  if (v.notasImportantes && profile.notasImportantes) {
    publicData.notasImportantes = profile.notasImportantes;
  }
  if (profile.modoPerdido) {
    publicData.mensajePerdido =
      profile.mensajePerdido?.trim() ||
      (isPet
        ? 'Estoy perdido, por favor llama a mi familia humana'
        : 'Estoy perdido, por favor llama a mi familia');
  }

  return publicData;
}

export async function getPublicBraceletByCode(
  codigoPublico: string
): Promise<PublicBraceletLookupResult> {
  return apiRequest<PublicBraceletLookupResult>(
    `/api/public/bracelets/${encodeURIComponent(codigoPublico.trim())}`,
    { useAuth: false }
  );
}

export async function registerPublicScan(
  codigoPublico: string,
  ubicacionAproximada?: ApproximateLocation,
  _notifyContext?: { personName?: string; modoPerdido?: boolean }
): Promise<ScanLog | null> {
  try {
    const res = await apiRequest<{ scanLog: ScanLog; quotaExceeded?: boolean }>(
      `/api/public/bracelets/${encodeURIComponent(codigoPublico.trim())}/scan`,
      {
        method: 'POST',
        body: { ubicacionAproximada },
        useAuth: false,
      }
    );

    if (res.quotaExceeded && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }

    return res.scanLog;
  } catch {
    return null;
  }
}

export async function updatePublicScanLocation(
  codigoPublico: string,
  scanId: string,
  ubicacionAproximada: ApproximateLocation,
  _notifyContext?: { personName?: string; modoPerdido?: boolean }
): Promise<ScanLog | null> {
  try {
    const res = await apiRequest<{ scanLog: ScanLog; quotaExceeded?: boolean }>(
      `/api/public/bracelets/${encodeURIComponent(codigoPublico.trim())}/scan/${encodeURIComponent(scanId)}/location`,
      {
        method: 'PATCH',
        body: { ubicacionAproximada },
        useAuth: false,
      }
    );

    if (res.quotaExceeded && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }

    return res.scanLog;
  } catch {
    return null;
  }
}

// ---------- FUNCIONES DEL PANEL FAMILIAR ----------

export interface FamilyBraceletCardItem {
  bracelet: Bracelet;
  profile: Profile;
  permiso: 'propietario' | 'co-administrador';
  lastScan: ScanLog | null;
  scanCount: number;
}

export interface CoAdminDetail {
  membership: FamilyMember;
  user: Pick<User, 'id' | 'nombre' | 'correo' | 'telefono'>;
}

export interface BraceletDetailForUser {
  bracelet: Bracelet;
  profile: Profile;
  permiso: 'propietario' | 'co-administrador';
  scanLogs: ScanLog[];
  coAdmins: CoAdminDetail[];
  invitations: CoAdminInvitation[];
}

export interface FamilyDashboardData {
  items: FamilyBraceletCardItem[];
  assignedPending: Bracelet[];
}

export async function getFamilyDashboardData(): Promise<FamilyDashboardData> {
  return apiRequest<FamilyDashboardData>('/api/family/bracelets');
}

export async function getFamilyBraceletsForUser(): Promise<FamilyBraceletCardItem[]> {
  const res = await getFamilyDashboardData();
  return res.items;
}

export async function getBraceletDetailForUser(
  braceletId: string
): Promise<BraceletDetailForUser> {
  return apiRequest<BraceletDetailForUser>(
    `/api/family/bracelets/${encodeURIComponent(braceletId)}`
  );
}

export async function getAvailableUnactivatedBracelets(): Promise<Bracelet[]> {
  const res = await apiRequest<{ bracelets: Bracelet[] }>('/api/family/unactivated');
  return res.bracelets;
}

export async function validateUnactivatedCode(codigoPublico: string): Promise<{
  ok: boolean;
  message: string;
  bracelet?: Bracelet;
}> {
  return apiRequest<{ ok: boolean; message: string; bracelet?: Bracelet }>(
    '/api/family/validate-code',
    {
      method: 'POST',
      body: { codigoPublico },
    }
  );
}

export async function activateBraceletForUser(
  codigoPublico: string,
  profileInput: Omit<Profile, 'id' | 'braceletId'>
): Promise<{ bracelet: Bracelet; profile: Profile }> {
  return apiRequest<{ bracelet: Bracelet; profile: Profile }>('/api/family/activate', {
    method: 'POST',
    body: { codigoPublico, profile: profileInput },
  });
}

export async function updateProfileForUser(
  profileId: string,
  updatedFields: Partial<Omit<Profile, 'id' | 'braceletId'>>
): Promise<Profile> {
  const res = await apiRequest<{ profile: Profile }>(
    `/api/family/profiles/${encodeURIComponent(profileId)}`,
    {
      method: 'PATCH',
      body: updatedFields,
    }
  );
  return res.profile;
}

export async function toggleLostModeForUser(
  profileId: string,
  modoPerdido: boolean,
  mensajePerdido: string
): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/api/family/profiles/${encodeURIComponent(profileId)}/lost-mode`,
    {
      method: 'POST',
      body: { modoPerdido, mensajePerdido },
    }
  );
}

export async function setBraceletActiveStateForUser(
  braceletId: string,
  newState: 'activa' | 'desactivada'
): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/api/family/bracelets/${encodeURIComponent(braceletId)}/state`,
    {
      method: 'POST',
      body: { estado: newState },
    }
  );
}

export async function replaceLostBraceletForUser(
  oldBraceletId: string,
  preferredNewCode?: string
): Promise<Bracelet> {
  const res = await apiRequest<{ bracelet: Bracelet }>(
    `/api/family/bracelets/${encodeURIComponent(oldBraceletId)}/replace`,
    {
      method: 'POST',
      body: { preferredNewCode },
    }
  );
  return res.bracelet;
}

export async function inviteCoAdminForProfile(
  profileId: string,
  email: string,
  nombreInvitado: string
): Promise<{ invitation: CoAdminInvitation; linkedImmediately: boolean }> {
  return apiRequest<{ invitation: CoAdminInvitation; linkedImmediately: boolean }>(
    `/api/family/profiles/${encodeURIComponent(profileId)}/invite`,
    {
      method: 'POST',
      body: { email, nombreInvitado },
    }
  );
}

export async function removeCoAdminAccess(
  profileId: string,
  targetMembershipId: string
): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/api/family/profiles/${encodeURIComponent(profileId)}/coadmins/${encodeURIComponent(targetMembershipId)}`,
    { method: 'DELETE' }
  );
}

export async function cancelCoAdminInvitation(
  profileId: string,
  invitationId: string
): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/api/family/profiles/${encodeURIComponent(profileId)}/invitations/${encodeURIComponent(invitationId)}`,
    { method: 'DELETE' }
  );
}

export async function deleteProfileAndBracelet(profileId: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/api/family/profiles/${encodeURIComponent(profileId)}`,
    { method: 'DELETE' }
  );
}

export async function getNotificationsForUser(): Promise<FamilyNotification[]> {
  const res = await apiRequest<{ notifications: FamilyNotification[] }>(
    '/api/family/notifications'
  );
  return res.notifications;
}

export async function markNotificationRead(notifId: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/api/family/notifications/${encodeURIComponent(notifId)}/read`,
    { method: 'POST' }
  );
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiRequest<{ ok: boolean }>('/api/family/notifications/read-all', {
    method: 'POST',
  });
}
