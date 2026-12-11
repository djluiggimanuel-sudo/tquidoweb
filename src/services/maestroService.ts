import type { AuditLog, Batch, Bracelet, ProfileSubjectType, User } from '../types/domain';
import { apiRequest, setSessionInMemory } from './apiClient';

export interface MaestroStatusResponse {
  maestroEmail: string;
  envConfigured: boolean;
  needsInitialClaim: boolean;
}

export interface MaestroOverviewMetrics {
  totalUsuarios: number;
  usuariosActivos: number;
  pulserasActivas: number;
  pulserasSinActivar: number;
  pulserasBloqueadasOPerdidas: number;
  escaneosDelMes: number;
  totalEscaneos: number;
}

export interface MaestroUserRow extends Omit<User, 'passwordHash'> {
  pulserasPropias: number;
  pulserasAdministradas: number;
}

export interface MaestroBraceletRow extends Bracelet {
  ownerNombre: string | null;
  ownerCorreo: string | null;
  profileId: string | null;
  personaNombre: string | null;
  tipoPerfil?: ProfileSubjectType;
  modoPerdido: boolean;
  totalEscaneos: number;
}

export interface MaestroBatchRow extends Batch {
  creadasEnLote: number;
  sinActivarEnLote: number;
}

export interface MaestroAuditRow extends AuditLog {
  actorNombre: string;
}

export interface MaestroOverviewResponse {
  metrics: MaestroOverviewMetrics;
  users: MaestroUserRow[];
  bracelets: MaestroBraceletRow[];
  batches: MaestroBatchRow[];
  auditLogs: MaestroAuditRow[];
}

export async function getMaestroStatus(): Promise<MaestroStatusResponse> {
  return apiRequest<MaestroStatusResponse>('/api/maestro/status', { useAuth: false });
}

export async function claimInitialMaestroPassword(password: string): Promise<User> {
  const res = await apiRequest<{ token: string; user: User }>('/api/maestro/claim', {
    method: 'POST',
    body: { password },
    useAuth: false,
  });
  setSessionInMemory(res.token, res.user);
  return res.user;
}

export async function loginMaestro(email: string, password: string): Promise<User> {
  const res = await apiRequest<{ token: string; user: User }>('/api/maestro/login', {
    method: 'POST',
    body: { email, password },
    useAuth: false,
  });
  setSessionInMemory(res.token, res.user);
  return res.user;
}

export async function getMaestroOverview(): Promise<MaestroOverviewResponse> {
  return apiRequest<MaestroOverviewResponse>('/api/maestro/overview');
}

export async function createMaestroBatch(
  nombre: string,
  cantidad: number
): Promise<{ batch: Batch; bracelets: Bracelet[] }> {
  return apiRequest<{ batch: Batch; bracelets: Bracelet[] }>('/api/maestro/batches', {
    method: 'POST',
    body: { nombre, cantidad },
  });
}

export async function getBatchBracelets(
  batchId: string
): Promise<{ batch: Batch; bracelets: Bracelet[] }> {
  return apiRequest<{ batch: Batch; bracelets: Bracelet[] }>(
    `/api/maestro/batches/${encodeURIComponent(batchId)}/bracelets`
  );
}

export async function updateMaestroUserStatus(
  userId: string,
  estado: 'activo' | 'bloqueado'
): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/api/maestro/users/${encodeURIComponent(userId)}/status`,
    {
      method: 'POST',
      body: { estado },
    }
  );
}

export async function updateMaestroBraceletStatus(
  braceletId: string,
  estado: 'activa' | 'desactivada'
): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/api/maestro/bracelets/${encodeURIComponent(braceletId)}/status`,
    {
      method: 'POST',
      body: { estado },
    }
  );
}

export async function reassignMaestroBracelet(
  braceletId: string,
  newOwnerId: string | null
): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/api/maestro/bracelets/${encodeURIComponent(braceletId)}/reassign`,
    {
      method: 'POST',
      body: { newOwnerId },
    }
  );
}

export interface BulkAssignPayload {
  braceletIds?: string[];
  fromBatchName?: string;
  takeCount?: number;
  targetUserId?: string;
  newBuyer?: {
    nombre: string;
    correo: string;
    telefono: string;
    password: string;
  };
  activateNow?: boolean;
  defaultProfile?: {
    tipoPerfil?: ProfileSubjectType;
    ciudad?: string;
    nombreBase?: string;
  };
  namesByBraceletId?: Record<string, string>;
}

export interface BulkAssignResponse {
  ok: boolean;
  assignedCount: number;
  assignedCodes: string[];
  buyer: Omit<User, 'passwordHash'>;
  createdNewBuyer: boolean;
  activatedNow: boolean;
}

export async function assignMaestroBraceletsBulk(
  payload: BulkAssignPayload
): Promise<BulkAssignResponse> {
  return apiRequest<BulkAssignResponse>('/api/maestro/bracelets/assign-bulk', {
    method: 'POST',
    body: payload,
  });
}
