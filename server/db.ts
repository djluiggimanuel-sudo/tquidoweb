import fs from 'node:fs';
import path from 'node:path';
import type {
  AuditLog,
  Batch,
  Bracelet,
  CoAdminInvitation,
  FamilyMember,
  FamilyNotification,
  Profile,
  PublicProfileData,
  ScanLog,
  StoredPushSubscription,
  User,
} from '../src/types/domain.ts';

export interface ServerDatabase {
  users: User[];
  bracelets: Bracelet[];
  profiles: Profile[];
  familyMembers: FamilyMember[];
  invitations: CoAdminInvitation[];
  scanLogs: ScanLog[];
  notifications: FamilyNotification[];
  batches: Batch[];
  auditLogs: AuditLog[];
  pushSubscriptions: StoredPushSubscription[];
  vapidKeys?: { publicKey: string; privateKey: string; subject: string };
  maestroPasswordHash: string | null;
  productionCleaned?: boolean;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.resolve(DATA_DIR, 'pulseraqr-server.json');

function ensureSafeDbPath(): string {
  if (!DB_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Ruta de almacenamiento inválida.');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  return DB_FILE;
}

function createSeedDatabase(): ServerDatabase {
  const users: User[] = [
    {
      id: 'usr_maestro_admin',
      nombre: 'Administrador Maestro',
      correo: 'maestro@pulseraqr.co',
      telefono: '+57 310 555 0199',
      rol: 'maestro',
      estado: 'activo',
      fechaCreacion: '2026-08-01T08:00:00.000Z',
      consentimientoAceptado: {
        fecha: '2026-08-01T08:00:00.000Z',
        version: 'v1.0-CO-2026',
      },
    },
  ];

  return {
    users,
    bracelets: [],
    profiles: [],
    familyMembers: [],
    invitations: [],
    scanLogs: [],
    notifications: [],
    batches: [],
    auditLogs: [],
    pushSubscriptions: [],
    maestroPasswordHash: null,
    productionCleaned: true,
  };
}

const DEMO_USER_IDS = new Set(['usr_fam_restrepo', 'usr_fam_morales']);
const DEMO_BATCH_IDS = new Set(['batch_01', 'batch_02']);
const DEMO_BRACELET_IDS = new Set([
  'brc_hernando',
  'brc_sofia',
  'brc_mateo',
  'brc_milo',
  'brc_sin_activar',
]);
const DEMO_PROFILE_IDS = new Set(['prof_hernando', 'prof_sofia', 'prof_mateo', 'prof_milo']);
const DEMO_MEMBER_IDS = new Set(['fm_1', 'fm_2', 'fm_3', 'fm_4']);
const DEMO_SCAN_IDS = new Set(['scan_01', 'scan_02']);
const DEMO_NOTIF_IDS = new Set(['notif_01', 'notif_02']);
const DEMO_AUDIT_IDS = new Set(['aud_01']);

let dbCache: ServerDatabase = loadDbFromDisk();

function loadDbFromDisk(): ServerDatabase {
  const filePath = ensureSafeDbPath();
  if (!fs.existsSync(filePath)) {
    const seeded = createSeedDatabase();
    fs.writeFileSync(filePath, JSON.stringify(seeded, null, 2), 'utf8');
    return seeded;
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ServerDatabase>;
    const seed = createSeedDatabase();
    const merged: ServerDatabase = {
      ...seed,
      ...parsed,
      pushSubscriptions: Array.isArray(parsed.pushSubscriptions) ? parsed.pushSubscriptions : [],
    };
    if (!parsed.productionCleaned) {
      merged.users = merged.users.filter((u) => !DEMO_USER_IDS.has(u.id));
      merged.batches = merged.batches.filter((b) => !DEMO_BATCH_IDS.has(b.id));
      merged.bracelets = merged.bracelets.filter((b) => !DEMO_BRACELET_IDS.has(b.id));
      merged.profiles = merged.profiles.filter((p) => !DEMO_PROFILE_IDS.has(p.id));
      merged.familyMembers = merged.familyMembers.filter(
        (m) => !DEMO_MEMBER_IDS.has(m.id) && !DEMO_USER_IDS.has(m.userId) && !DEMO_PROFILE_IDS.has(m.profileId)
      );
      merged.scanLogs = merged.scanLogs.filter(
        (s) => !DEMO_SCAN_IDS.has(s.id) && !DEMO_BRACELET_IDS.has(s.braceletId)
      );
      merged.notifications = merged.notifications.filter(
        (n) => !DEMO_NOTIF_IDS.has(n.id) && !DEMO_USER_IDS.has(n.userId) && !DEMO_BRACELET_IDS.has(n.braceletId)
      );
      merged.auditLogs = merged.auditLogs.filter((a) => !DEMO_AUDIT_IDS.has(a.id));
      merged.pushSubscriptions = merged.pushSubscriptions.filter(
        (s) => !DEMO_USER_IDS.has(s.userId)
      );
      merged.productionCleaned = true;
      fs.writeFileSync(filePath, JSON.stringify(merged, null, 2), 'utf8');
    }
    return merged;
  } catch {
    const seeded = createSeedDatabase();
    fs.writeFileSync(filePath, JSON.stringify(seeded, null, 2), 'utf8');
    return seeded;
  }
}

export function getDb(): ServerDatabase {
  return dbCache;
}

export function saveDb(next: ServerDatabase): ServerDatabase {
  const filePath = ensureSafeDbPath();
  dbCache = next;
  fs.writeFileSync(filePath, JSON.stringify(next, null, 2), 'utf8');
  return dbCache;
}

export function sanitizeUserForResponse(user: User): Omit<User, 'passwordHash'> {
  const { passwordHash: _omit, ...safe } = user;
  return safe;
}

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
