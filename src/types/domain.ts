export type UserRole = 'familia' | 'maestro';
export type UserStatus = 'activo' | 'bloqueado';

export interface ConsentRecord {
  fecha: string;
  version: string;
}

export interface NotificationPreferences {
  pushEnabled: boolean;
  emailAvisos: string;
  whatsappAvisos: string;
}

export interface User {
  id: string;
  nombre: string;
  correo: string;
  telefono: string;
  rol: UserRole;
  estado: UserStatus;
  fechaCreacion: string;
  consentimientoAceptado: ConsentRecord;
  passwordHash?: string;
  notificationPreferences?: NotificationPreferences;
}

export type BraceletStatus = 'sin_activar' | 'activa' | 'desactivada' | 'perdida';

export interface Bracelet {
  id: string;
  codigoPublico: string; // Mínimo 16 caracteres aleatorios, nunca consecutivo
  lote: string;
  estado: BraceletStatus;
  ownerId: string | null;
  fechaActivacion: string | null;
  reemplazadaPorCodigo?: string;
}

export interface EmergencyContact {
  id: string;
  nombre: string;
  parentesco: string;
  telefono: string;
  whatsapp: string;
  prioridad: number; // 1 = principal, hasta 4
}

export type ProfileSubjectType = 'persona' | 'mascota';

export type AvatarPreset =
  | 'abuelo'
  | 'nina'
  | 'deportista'
  | 'motociclista'
  | 'nino'
  | 'abuela'
  | 'perro'
  | 'gato'
  | 'mascota'
  | 'general';

export type ProfileFieldKey =
  | 'nombreCompleto'
  | 'apodo'
  | 'foto'
  | 'especieRaza'
  | 'fechaNacimiento'
  | 'ciudad'
  | 'tipoSangre'
  | 'alergias'
  | 'medicamentos'
  | 'condiciones'
  | 'epsSeguro'
  | 'instruccionesAyuda'
  | 'notasImportantes'
  | 'contactos'
  | 'direccionResidencia'
  | 'numeroDocumento'
  | 'informacionAdicional';

export type FieldVisibilityMap = Record<ProfileFieldKey, boolean>;

export interface Profile {
  id: string;
  braceletId: string;
  // Tipo de integrante: persona o mascota (por defecto persona para fichas existentes)
  tipoPerfil?: ProfileSubjectType;
  especieMascota?: string;
  razaColor?: string;
  // Identidad
  nombreCompleto: string;
  apodo: string;
  fotoUrl?: string;
  avatarPreset: AvatarPreset;
  fechaNacimiento: string; // YYYY-MM-DD (se muestra la edad)
  ciudad: string;
  // Salud y cuidados
  tipoSangre: string;
  alergias: string;
  medicamentos: string;
  condicionesSeleccionadas: string[];
  condicionTextoLibre: string;
  epsSeguro: string;
  instruccionesAyuda: string;
  notasImportantes: string;
  // Contactos (1 a 4)
  contactos: EmergencyContact[];
  // Privado por defecto
  direccionResidencia: string;
  numeroDocumento: string;
  informacionAdicional: string;
  // Control de privacidad y modo perdido
  visibilidad: FieldVisibilityMap;
  modoPerdido: boolean;
  mensajePerdido: string;
}

export interface FamilyMember {
  id: string;
  userId: string;
  profileId: string;
  permiso: 'propietario' | 'co-administrador';
  fechaAgregado?: string;
}

export interface CoAdminInvitation {
  id: string;
  profileId: string;
  braceletId: string;
  invitedByUserId: string;
  invitedEmail: string;
  nombreInvitado: string;
  estado: 'pendiente' | 'aceptada';
  fechaCreacion: string;
  codigoInvitacion: string;
}

export interface ApproximateLocation {
  lat: number;
  lng: number;
  precisionMetros?: number;
  direccion?: string;
  ciudad?: string;
  fuente?: 'gps' | 'red';
}

export interface ScanLog {
  id: string;
  braceletId: string;
  fechaHora: string;
  ubicacionAproximada?: ApproximateLocation;
  agenteUsuario: string;
}

export interface FamilyNotification {
  id: string;
  userId: string;
  braceletId: string;
  profileName: string;
  fechaHora: string;
  modoPerdido: boolean;
  ubicacionAproximada?: ApproximateLocation;
  leida: boolean;
  mensajeResumen: string;
  canalesEnviados?: string[];
}

export interface StoredPushSubscription {
  id: string;
  userId: string;
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Batch {
  id: string;
  nombre: string;
  cantidad: number;
  fecha: string;
  creadoPor: string;
}

export interface AuditLog {
  id: string;
  actorId: string;
  accion: string;
  entidad: string;
  detalle: string;
  fecha: string;
}

/**
 * Proyección estrictamente pública para la página del QR (/p/:codigo).
 * Regla de privacidad obligatoria (Sección 7):
 * Ningún campo privado viaja jamás al navegador en la vista pública.
 */
export interface PublicProfileData {
  tipoPerfil?: ProfileSubjectType;
  especieMascota?: string;
  razaColor?: string;
  nombreCompleto?: string;
  apodo?: string;
  fotoUrl?: string;
  avatarPreset?: AvatarPreset;
  edad?: number;
  ciudad?: string;
  tipoSangre?: string;
  alergias?: string;
  medicamentos?: string;
  condiciones?: string[];
  condicionTextoLibre?: string;
  epsSeguro?: string;
  instruccionesAyuda?: string;
  notasImportantes?: string;
  contactos: EmergencyContact[];
  modoPerdido: boolean;
  mensajePerdido?: string;
}

export type PublicBraceletLookupResult =
  | {
      status: 'activa';
      codigoPublico: string;
      profile: PublicProfileData;
    }
  | {
      status: 'sin_activar';
      codigoPublico: string;
    }
  | {
      status: 'desactivada';
      codigoPublico: string;
    }
  | {
      status: 'no_encontrada';
      codigoPublico: string;
    };
