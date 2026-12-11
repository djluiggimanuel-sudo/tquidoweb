import React, { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Copy,
  Download,
  ExternalLink,
  History,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  PawPrint,
  Plus,
  QrCode,
  RefreshCw,
  Trash2,
  Upload,
  User as UserIcon,
  UserPlus,
  Users,
} from 'lucide-react';
import { PersonAvatar } from '../components/illustrations/FamilyIllustrations';
import { Button } from '../components/ui/Button';
import { PrivacyToggle } from '../components/ui/PrivacyToggle';
import { StatusChip } from '../components/ui/StatusChip';
import { Toast } from '../components/ui/Toast';
import { TquidoLoader } from '../components/ui/TquidoLoader';
import {
  BraceletDetailForUser,
  calculateAgeFromBirthDate,
  cancelCoAdminInvitation,
  deleteProfileAndBracelet,
  getAvailableUnactivatedBracelets,
  getBraceletDetailForUser,
  inviteCoAdminForProfile,
  removeCoAdminAccess,
  replaceLostBraceletForUser,
  setBraceletActiveStateForUser,
  toggleLostModeForUser,
  updateProfileForUser,
} from '../services/braceletService';
import {
  buildMailtoScanAlertUrl,
  buildWhatsAppScanShareUrl,
} from '../services/notificationService';
import {
  AvatarPreset,
  Bracelet,
  EmergencyContact,
  FieldVisibilityMap,
  ProfileFieldKey,
  ProfileSubjectType,
  User,
} from '../types/domain';
import { compressProfilePhoto } from '../utils/imageCompression';

interface BraceletDetailPageProps {
  user: User;
  braceletId: string;
  onBackToPanel: () => void;
  onSelectBraceletId: (nextBraceletId: string) => void;
  onOpenPublicProfile: (codigoPublico: string) => void;
}

type DetailTab = 'ficha' | 'privacidad' | 'escaneos' | 'pulsera';

const COMMON_CONDITIONS = [
  'Autismo',
  'Alzheimer o pérdida de memoria',
  'Epilepsia',
  'Discapacidad visual',
  'Discapacidad auditiva',
];

const PET_CONDITIONS = [
  'Amigable con personas',
  'Miedoso con extraños',
  'Se asusta con pólvora o truenos',
  'Dieta especial',
  'Esterilizado',
  'Vacunas al día',
];

const PET_SPECIES = ['Perro', 'Gato', 'Otra mascota'];

const BLOOD_TYPES = ['No especificado', 'O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

const HUMAN_AVATAR_PRESETS: { id: AvatarPreset; label: string }[] = [
  { id: 'nina', label: 'Niña' },
  { id: 'nino', label: 'Niño' },
  { id: 'abuelo', label: 'Abuelo' },
  { id: 'abuela', label: 'Abuela' },
  { id: 'deportista', label: 'Deportista' },
  { id: 'motociclista', label: 'Motociclista' },
  { id: 'general', label: 'General' },
];

const PET_AVATAR_PRESETS: { id: AvatarPreset; label: string }[] = [
  { id: 'perro', label: 'Perro' },
  { id: 'gato', label: 'Gato' },
  { id: 'mascota', label: 'Otra mascota' },
];

const PET_PRESET_IDS: AvatarPreset[] = ['perro', 'gato', 'mascota'];

export const BraceletDetailPage: React.FC<BraceletDetailPageProps> = ({
  user,
  braceletId,
  onBackToPanel,
  onSelectBraceletId,
  onOpenPublicProfile,
}) => {
  const [detail, setDetail] = useState<BraceletDetailForUser | null>(null);
  const [availableReplacements, setAvailableReplacements] = useState<Bracelet[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(true);

  const [tab, setTab] = useState<DetailTab>('ficha');
  const [savedNotice, setSavedNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Estado local sincronizado con el perfil
  const [tipoPerfil, setTipoPerfil] = useState<ProfileSubjectType>('persona');
  const [especieMascota, setEspecieMascota] = useState('Perro');
  const [razaColor, setRazaColor] = useState('');
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [apodo, setApodo] = useState('');
  const [avatarPreset, setAvatarPreset] = useState<AvatarPreset>('general');
  const [fotoUrl, setFotoUrl] = useState<string | undefined>(undefined);
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [ciudad, setCiudad] = useState('');
  const [tipoSangre, setTipoSangre] = useState('No especificado');
  const [alergias, setAlergias] = useState('');
  const [medicamentos, setMedicamentos] = useState('');
  const [condicionesSeleccionadas, setCondicionesSeleccionadas] = useState<string[]>([]);
  const [condicionTextoLibre, setCondicionTextoLibre] = useState('');
  const [epsSeguro, setEpsSeguro] = useState('');
  const [instruccionesAyuda, setInstruccionesAyuda] = useState('');
  const [notasImportantes, setNotasImportantes] = useState('');
  const [direccionResidencia, setDireccionResidencia] = useState('');
  const [numeroDocumento, setNumeroDocumento] = useState('');
  const [informacionAdicional, setInformacionAdicional] = useState('');
  const [contactos, setContactos] = useState<EmergencyContact[]>([]);
  const [visibilidad, setVisibilidad] = useState<FieldVisibilityMap>({
    nombreCompleto: true,
    apodo: true,
    foto: true,
    fechaNacimiento: true,
    ciudad: true,
    especieRaza: true,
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
  });

  // Modo perdido
  const [lostMessage, setLostMessage] = useState('Estoy perdido, por favor llama a mi familia');

  // Invitar co-administrador
  const [coName, setCoName] = useState('');
  const [coEmail, setCoEmail] = useState('');
  const [coInviteFeedback, setCoInviteFeedback] = useState('');

  // QR, desactivar y reemplazo
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [replacementChoice, setReplacementChoice] = useState<string>('');
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [confirmDeleteProfile, setConfirmDeleteProfile] = useState(false);

  const syncFormFields = useCallback((loaded: BraceletDetailForUser) => {
    const nextTipo: ProfileSubjectType = loaded.profile.tipoPerfil || 'persona';
    setTipoPerfil(nextTipo);
    setEspecieMascota(loaded.profile.especieMascota || 'Perro');
    setRazaColor(loaded.profile.razaColor || '');
    setNombreCompleto(loaded.profile.nombreCompleto);
    setApodo(loaded.profile.apodo);
    setAvatarPreset(loaded.profile.avatarPreset);
    setFotoUrl(loaded.profile.fotoUrl);
    setFechaNacimiento(loaded.profile.fechaNacimiento);
    setCiudad(loaded.profile.ciudad);
    setTipoSangre(loaded.profile.tipoSangre || 'No especificado');
    setAlergias(loaded.profile.alergias);
    setMedicamentos(loaded.profile.medicamentos);
    setCondicionesSeleccionadas(loaded.profile.condicionesSeleccionadas);
    setCondicionTextoLibre(loaded.profile.condicionTextoLibre);
    setEpsSeguro(loaded.profile.epsSeguro);
    setInstruccionesAyuda(loaded.profile.instruccionesAyuda);
    setNotasImportantes(loaded.profile.notasImportantes);
    setDireccionResidencia(loaded.profile.direccionResidencia);
    setNumeroDocumento(loaded.profile.numeroDocumento);
    setInformacionAdicional(loaded.profile.informacionAdicional);
    setContactos(loaded.profile.contactos);
    setVisibilidad({
      ...loaded.profile.visibilidad,
      especieRaza: loaded.profile.visibilidad.especieRaza ?? true,
    });
    setLostMessage(
      loaded.profile.mensajePerdido ||
        (nextTipo === 'mascota'
          ? 'Estoy perdido, por favor llama a mi familia humana'
          : 'Estoy perdido, por favor llama a mi familia')
    );
  }, []);

  const refreshDetail = useCallback(
    async (syncForm = false) => {
      try {
        const [loaded, unactivated] = await Promise.all([
          getBraceletDetailForUser(braceletId),
          getAvailableUnactivatedBracelets(),
        ]);
        setDetail(loaded);
        setAvailableReplacements(unactivated);
        setReplacementChoice((prev) =>
          unactivated.some((b) => b.codigoPublico === prev)
            ? prev
            : unactivated[0]?.codigoPublico || ''
        );
        if (syncForm) {
          syncFormFields(loaded);
        }
      } catch {
        if (syncForm) {
          setDetail(null);
        }
      } finally {
        setLoadingDetail(false);
      }
    },
    [braceletId, syncFormFields]
  );

  useEffect(() => {
    setLoadingDetail(true);
    refreshDetail(true);
  }, [refreshDetail]);

  const publicUrl = detail
    ? `${typeof window !== 'undefined' ? window.location.origin : 'https://tquido.co'}/p/${detail.bracelet.codigoPublico}`
    : '';

  useEffect(() => {
    if (!publicUrl) return;
    QRCode.toDataURL(publicUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#1F2937', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [publicUrl]);

  if (loadingDetail && !detail) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <TquidoLoader />
      </main>
    );
  }

  if (!detail) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <section className="tq-card p-8 text-center space-y-4">
          <h1 className="text-2xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
            No encontramos esta pulsera en tu cuenta
          </h1>
          <Button variant="primary" onClick={onBackToPanel}>
            Volver al panel familiar
          </Button>
        </section>
      </main>
    );
  }

  const { bracelet, profile, permiso, scanLogs, coAdmins, invitations } = detail;
  const edad = calculateAgeFromBirthDate(profile.fechaNacimiento);
  const isLostMode = profile.modoPerdido;
  const isDeactivated = bracelet.estado === 'desactivada' || bracelet.estado === 'perdida';
  const isPet = tipoPerfil === 'mascota';
  const isProfilePet = profile.tipoPerfil === 'mascota';
  const activeAvatarPresets = isPet ? PET_AVATAR_PRESETS : HUMAN_AVATAR_PRESETS;
  const activeConditions = isPet ? PET_CONDITIONS : COMMON_CONDITIONS;

  const handleSelectSubjectType = (nextType: ProfileSubjectType) => {
    setTipoPerfil(nextType);
    if (nextType === 'mascota') {
      if (!PET_PRESET_IDS.includes(avatarPreset)) {
        setAvatarPreset(especieMascota === 'Gato' ? 'gato' : especieMascota === 'Otra mascota' ? 'mascota' : 'perro');
      }
      if (!lostMessage || lostMessage === 'Estoy perdido, por favor llama a mi familia') {
        setLostMessage('Estoy perdido, por favor llama a mi familia humana');
      }
    } else if (PET_PRESET_IDS.includes(avatarPreset)) {
      setAvatarPreset('general');
    }
  };

  const flashSaved = (msg = '¡Listo! Guardamos los cambios.') => {
    setErrorMsg('');
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(''), 3800);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const compressed = await compressProfilePhoto(file);
      setFotoUrl(compressed);
      await updateProfileForUser(profile.id, { fotoUrl: compressed });
      await refreshDetail(false);
      flashSaved('¡Listo! Guardamos la foto.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Algo salió mal. Inténtalo de nuevo en un momento.');
    }
  };

  const handleSaveData = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (nombreCompleto.trim().length < 2) {
      setErrorMsg('El nombre completo es obligatorio.');
      return;
    }
    if (contactos.length < 1) {
      setErrorMsg('Debe haber al menos 1 contacto familiar.');
      return;
    }
    for (const c of contactos) {
      if (!c.nombre.trim() || !c.parentesco.trim() || c.telefono.replace(/\D/g, '').length < 7) {
        setErrorMsg('Revisa que todos los contactos tengan nombre, parentesco y teléfono.');
        return;
      }
    }

    try {
      await updateProfileForUser(profile.id, {
        tipoPerfil,
        especieMascota: isPet ? especieMascota.trim() || 'Perro' : undefined,
        razaColor: isPet ? razaColor.trim() : undefined,
        nombreCompleto: nombreCompleto.trim(),
        apodo: apodo.trim(),
        avatarPreset,
        fotoUrl,
        fechaNacimiento,
        ciudad: ciudad.trim(),
        tipoSangre: isPet || tipoSangre === 'No especificado' ? '' : tipoSangre,
        alergias: alergias.trim(),
        medicamentos: medicamentos.trim(),
        condicionesSeleccionadas,
        condicionTextoLibre: condicionTextoLibre.trim(),
        epsSeguro: epsSeguro.trim(),
        instruccionesAyuda: instruccionesAyuda.trim(),
        notasImportantes: notasImportantes.trim(),
        direccionResidencia: direccionResidencia.trim(),
        numeroDocumento: numeroDocumento.trim(),
        informacionAdicional: informacionAdicional.trim(),
        contactos: contactos.map((c, idx) => ({
          ...c,
          prioridad: idx + 1,
          whatsapp: c.whatsapp.trim() || `57${c.telefono.replace(/\D/g, '')}`,
        })),
      });
      await refreshDetail(false);
      flashSaved('¡Listo! Guardamos los cambios.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Algo salió mal. Inténtalo de nuevo en un momento.');
    }
  };

  const handleToggleVisibility = async (key: ProfileFieldKey, nextVal: boolean) => {
    const nextMap = { ...visibilidad, [key]: nextVal };
    setVisibilidad(nextMap);
    try {
      await updateProfileForUser(profile.id, { visibilidad: nextMap });
      await refreshDetail(false);
      flashSaved('¡Listo! Guardamos los cambios.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Algo salió mal. Inténtalo de nuevo en un momento.');
    }
  };

  const handleToggleLostMode = async () => {
    const nextState = !isLostMode;
    try {
      await toggleLostModeForUser(profile.id, nextState, lostMessage);
      await refreshDetail(false);
      flashSaved(
        nextState
          ? 'Modo perdido activado. Avisaremos a tu familia cada vez que escaneen la pulsera.'
          : 'Modo perdido desactivado.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Algo salió mal. Inténtalo de nuevo en un momento.');
    }
  };

  const handleSaveLostMessage = async () => {
    try {
      await toggleLostModeForUser(profile.id, isLostMode, lostMessage);
      await refreshDetail(false);
      flashSaved('¡Listo! Guardamos los cambios.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Algo salió mal. Inténtalo de nuevo en un momento.');
    }
  };

  const handleInviteCoAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setCoInviteFeedback('');
    try {
      const res = await inviteCoAdminForProfile(profile.id, coEmail, coName);
      setCoName('');
      setCoEmail('');
      await refreshDetail(false);
      setCoInviteFeedback(
        res.linkedImmediately
          ? `${res.invitation.nombreInvitado} ya tenía cuenta y fue agregado al instante como co-administrador.`
          : `Invitación creada para ${res.invitation.invitedEmail}. Cuando ingrese o cree su cuenta con ese correo verá la pulsera automáticamente.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No pudimos enviar la invitación.');
    }
  };

  const handleReplaceBracelet = async () => {
    setErrorMsg('');
    if (!replacementChoice) {
      setErrorMsg('Necesitas un código QR asignado por el administrador para hacer el reemplazo.');
      return;
    }
    try {
      const nextBracelet = await replaceLostBraceletForUser(bracelet.id, replacementChoice);
      setConfirmReplace(false);
      flashSaved(
        `¡Listo! Trasladamos la ficha al código ${nextBracelet.codigoPublico}.`
      );
      onSelectBraceletId(nextBracelet.id);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No pudimos reemplazar la pulsera.');
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `tquido-qr-${bracelet.codigoPublico}.png`;
    link.click();
  };

  const handleCopyPublicUrl = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Ignorar si clipboard no está disponible
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      {/* Navegación superior */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" onClick={onBackToPanel}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Volver al panel
        </Button>

        <Button
          variant="secondary"
          onClick={() => onOpenPublicProfile(bracelet.codigoPublico)}
        >
          <span>Abrir página pública</span>
          <ExternalLink className="w-4 h-4" aria-hidden="true" />
        </Button>
      </div>

      {/* Cabecera de persona + chip de estado + QR asignado */}
      <section className="tq-card p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <PersonAvatar
            nombre={profile.nombreCompleto}
            fotoUrl={fotoUrl}
            preset={avatarPreset}
            size="lg"
            modoPerdido={isLostMode}
          />
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip
                variant={
                  isDeactivated ? 'desactivada' : isLostMode ? 'modo_perdido' : 'activa'
                }
              >
                {isDeactivated
                  ? 'Desactivada'
                  : isLostMode
                    ? 'Modo perdido'
                    : 'Activa'}
              </StatusChip>
              <span className="text-sm font-bold text-[#6B7280] dark:text-[#CBEAE7]">
                {permiso === 'propietario' ? 'Propietario' : 'Co-administrador'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-[28px] font-extrabold text-[#1F2937] dark:text-[#FFF7EE] break-words">
              {profile.nombreCompleto}
            </h1>
            <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7] font-semibold">
              {[
                isProfilePet ? profile.especieMascota || 'Mascota' : null,
                isProfilePet ? profile.razaColor : null,
                edad !== undefined ? `${edad} años` : null,
                profile.ciudad,
              ]
                .filter(Boolean)
                .join(' · ')}{' '}
              · Código <span className="font-mono text-[#1F2937] dark:text-[#FFF7EE]">{bracelet.codigoPublico}</span>
            </p>
          </div>
        </div>

        {/* Código QR asignado visible en la ficha */}
        <div className="rounded-[20px] bg-[#FFF7EE] dark:bg-[#094644] border border-[#DDF3F1] dark:border-[#DDF3F1]/20 p-3.5 flex items-center gap-4 shrink-0">
          <div className="w-24 h-24 rounded-[14px] bg-white p-1.5 flex items-center justify-center shrink-0 shadow-sm border border-[#1F2937]/10">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`Código QR asignado a ${profile.nombreCompleto} (${bracelet.codigoPublico})`}
                className="w-full h-full object-contain rounded-[8px]"
              />
            ) : (
              <QrCode className="w-10 h-10 text-[#0B6E6B]" aria-hidden="true" />
            )}
          </div>
          <div className="space-y-2 min-w-0">
            <div>
              <p className="text-xs font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">
                QR asignado
              </p>
              <p className="text-sm font-mono font-bold text-[#1F2937] dark:text-[#FFF7EE] break-all">
                {bracelet.codigoPublico}
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={handleDownloadQr}
              disabled={!qrDataUrl}
              className="px-4 text-sm"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Descargar QR
            </Button>
          </div>
        </div>
      </section>

      {/* Interruptor grande de Modo Perdido */}
      <section
        className={`rounded-[24px] p-6 shadow-[0_8px_24px_rgba(11,110,107,0.12)] dark:shadow-[0_10px_28px_rgba(4,34,33,0.35)] space-y-4 transition-colors ${
          isLostMode
            ? 'bg-[#FDE4E6] dark:bg-[#4E161D] text-[#1F2937] dark:text-[#FFF7EE] border border-transparent dark:border-[#FFB3B9]/35'
            : 'bg-white dark:bg-[#0B524F] dark:text-[#FFF7EE]'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle
              className={`w-6 h-6 shrink-0 mt-0.5 ${
                isLostMode
                  ? 'text-[#B42331] dark:text-[#FFB3B9]'
                  : 'text-[#0B6E6B] dark:text-[#7CE3DD]'
              }`}
              aria-hidden="true"
            />
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                Modo perdido
              </h2>
              <p
                className={`text-sm sm:text-base ${
                  isLostMode
                    ? 'text-[#1F2937]/85 dark:text-[#FFE3E6]'
                    : 'text-[#1F2937]/80 dark:text-[#CBEAE7]'
                }`}
              >
                Al activarlo, aparece una franja visible arriba de la ficha pública y cada escaneo avisa a tu familia.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isLostMode}
            onClick={handleToggleLostMode}
            disabled={isDeactivated}
            className={`min-h-[48px] px-6 rounded-full font-bold text-base shrink-0 whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50 ${
              isLostMode
                ? 'bg-[#B42331] text-white hover:bg-[#961B27]'
                : 'bg-white dark:bg-[#094644] text-[#B42331] dark:text-[#FFB3B9] border-2 border-[#B42331] dark:border-[#FFB3B9] hover:bg-[#FDE4E6] dark:hover:bg-[#B42331] dark:hover:text-white'
            }`}
          >
            {isLostMode ? 'Desactivar modo perdido' : 'Activar modo perdido'}
          </button>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="det-lost-message"
            className={`block text-sm font-bold ${
              isLostMode ? 'text-[#1F2937] dark:text-[#FFE3E6]' : 'text-[#1F2937] dark:text-[#FFF7EE]'
            }`}
          >
            Mensaje en la franja superior (cuando esté en modo perdido)
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="det-lost-message"
              type="text"
              value={lostMessage}
              onChange={(e) => setLostMessage(e.target.value)}
              placeholder="Estoy perdido, por favor llama a mi familia"
              className="tq-input flex-1"
            />
            <Button variant="secondary" onClick={handleSaveLostMessage}>
              Guardar mensaje
            </Button>
          </div>
        </div>
      </section>

      {/* 4 Pestañas oficiales del manual: Ficha, Privacidad, Escaneos, Pulsera */}
      <div
        role="tablist"
        aria-label="Secciones de la pulsera"
        className="flex items-center gap-2 overflow-x-auto pb-1"
      >
        {[
          { id: 'ficha' as const, label: 'Ficha' },
          { id: 'privacidad' as const, label: 'Privacidad' },
          { id: 'escaneos' as const, label: `Escaneos (${scanLogs.length})` },
          { id: 'pulsera' as const, label: 'Pulsera' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`min-h-[48px] px-5 rounded-full text-base font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === item.id
                ? 'bg-[#0B6E6B] text-white dark:bg-[#DDF3F1] dark:text-[#073C3A] shadow-sm'
                : 'bg-white dark:bg-[#0B524F] text-[#1F2937] dark:text-[#FFF7EE] hover:bg-[#DDF3F1] dark:hover:bg-[#116A67]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Ficha */}
      {tab === 'ficha' && (
        <form onSubmit={handleSaveData} className="tq-card p-6 sm:p-8 space-y-6">
          <div>
            <p className="text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-2">
              Tipo de perfil
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleSelectSubjectType('persona')}
                aria-pressed={!isPet}
                className={`min-h-[52px] px-4 py-2.5 rounded-[16px] border-2 flex items-center gap-3 text-left font-bold cursor-pointer transition-colors ${
                  !isPet
                    ? 'border-[#0B6E6B] dark:border-[#FF7A59] bg-[#DDF3F1] dark:bg-[#116A67] text-[#0B6E6B] dark:text-[#FFF7EE]'
                    : 'border-[#E5E7EB] dark:border-[#DDF3F1]/25 bg-white dark:bg-[#094644] text-[#1F2937] dark:text-[#FFF7EE]'
                }`}
              >
                <UserIcon className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Persona (pulsera)</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectSubjectType('mascota')}
                aria-pressed={isPet}
                className={`min-h-[52px] px-4 py-2.5 rounded-[16px] border-2 flex items-center gap-3 text-left font-bold cursor-pointer transition-colors ${
                  isPet
                    ? 'border-[#0B6E6B] dark:border-[#FF7A59] bg-[#DDF3F1] dark:bg-[#116A67] text-[#0B6E6B] dark:text-[#FFF7EE]'
                    : 'border-[#E5E7EB] dark:border-[#DDF3F1]/25 bg-white dark:bg-[#094644] text-[#1F2937] dark:text-[#FFF7EE]'
                }`}
              >
                <PawPrint className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Mascota (plaquita de collar)</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-[16px] bg-[#FFF7EE] dark:bg-[#094644]">
            <PersonAvatar
              nombre={nombreCompleto}
              fotoUrl={fotoUrl}
              preset={avatarPreset}
              size="lg"
            />
            <div className="flex-1 space-y-2 text-center sm:text-left">
              <p className="font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">Foto o avatar</p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <label className="min-h-[48px] px-5 rounded-full bg-white dark:bg-[#0B524F] border-2 border-[#0B6E6B] dark:border-[#DDF3F1] text-sm font-bold text-[#0B6E6B] dark:text-[#FFF7EE] inline-flex items-center gap-2 cursor-pointer hover:bg-[#DDF3F1]/60 dark:hover:bg-[#116A67]">
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  <span>Cambiar foto</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="sr-only"
                  />
                </label>
                {fotoUrl && (
                  <button
                    type="button"
                    onClick={() => setFotoUrl(undefined)}
                    className="min-h-[48px] px-4 rounded-full text-sm font-bold text-[#A3222D] bg-[#FDE4E6] cursor-pointer"
                  >
                    Usar avatar ilustrado
                  </button>
                )}
              </div>
              {!fotoUrl && (
                <div className="flex flex-wrap gap-1.5 pt-1 justify-center sm:justify-start">
                  {activeAvatarPresets.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setAvatarPreset(p.id)}
                      className={`min-h-[48px] px-4 py-2 rounded-full text-sm font-bold cursor-pointer transition-colors ${
                        avatarPreset === p.id
                          ? 'bg-[#0B6E6B] text-white dark:bg-[#DDF3F1] dark:text-[#073C3A]'
                          : 'bg-white dark:bg-[#0B524F] text-[#1F2937] dark:text-[#FFF7EE] border border-[#D1D5DB] dark:border-[#DDF3F1]/25 hover:bg-[#DDF3F1]/60 dark:hover:bg-[#116A67]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {isPet && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="det-especie" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                  Especie *
                </label>
                <select
                  id="det-especie"
                  value={especieMascota}
                  onChange={(e) => setEspecieMascota(e.target.value)}
                  className="tq-input"
                >
                  {PET_SPECIES.map((sp) => (
                    <option
                      key={sp}
                      value={sp}
                      className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]"
                    >
                      {sp}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="det-raza" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                  Raza, color o señas particulares
                </label>
                <input
                  id="det-raza"
                  type="text"
                  value={razaColor}
                  onChange={(e) => setRazaColor(e.target.value)}
                  placeholder="Ej. Criollo dorado, collar turquesa"
                  className="tq-input"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="det-nombre" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                {isPet ? 'Nombre de la mascota *' : 'Nombre completo *'}
              </label>
              <input
                id="det-nombre"
                type="text"
                value={nombreCompleto}
                onChange={(e) => setNombreCompleto(e.target.value)}
                className="tq-input"
              />
            </div>
            <div>
              <label htmlFor="det-apodo" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                {isPet ? 'Cómo responde (apodo)' : 'Cómo le gusta que le llamen (apodo)'}
              </label>
              <input
                id="det-apodo"
                type="text"
                value={apodo}
                onChange={(e) => setApodo(e.target.value)}
                className="tq-input"
              />
            </div>
            <div>
              <label htmlFor="det-nacimiento" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                {isPet ? 'Fecha de nacimiento aproximada' : 'Fecha de nacimiento'}
              </label>
              <input
                id="det-nacimiento"
                type="date"
                value={fechaNacimiento}
                onChange={(e) => setFechaNacimiento(e.target.value)}
                className="tq-input tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="det-ciudad" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                Ciudad
              </label>
              <input
                id="det-ciudad"
                type="text"
                value={ciudad}
                onChange={(e) => setCiudad(e.target.value)}
                className="tq-input"
              />
            </div>
            {!isPet && (
              <div>
                <label htmlFor="det-sangre" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                  Tipo de sangre
                </label>
                <select
                  id="det-sangre"
                  value={tipoSangre}
                  onChange={(e) => setTipoSangre(e.target.value)}
                  className="tq-input"
                >
                  {BLOOD_TYPES.map((bt) => (
                    <option
                      key={bt}
                      value={bt}
                      className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]"
                    >
                      {bt}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label htmlFor="det-eps" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                {isPet ? 'Veterinaria o seguro pet' : 'EPS o seguro'}
              </label>
              <input
                id="det-eps"
                type="text"
                value={epsSeguro}
                onChange={(e) => setEpsSeguro(e.target.value)}
                className="tq-input"
              />
            </div>
            <div>
              <label htmlFor="det-alergias" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                {isPet ? 'Alergias o alimentación especial' : 'Alergias'}
              </label>
              <input
                id="det-alergias"
                type="text"
                value={alergias}
                onChange={(e) => setAlergias(e.target.value)}
                className="tq-input"
              />
            </div>
            <div>
              <label htmlFor="det-medicamentos" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                {isPet ? 'Medicamentos o vacunas' : 'Medicamentos'}
              </label>
              <input
                id="det-medicamentos"
                type="text"
                value={medicamentos}
                onChange={(e) => setMedicamentos(e.target.value)}
                className="tq-input"
              />
            </div>
          </div>

          <div>
            <p className="text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-2">
              {isPet ? 'Carácter y cuidados' : 'Condiciones o discapacidad'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activeConditions.map((cond) => {
                const checked = condicionesSeleccionadas.includes(cond);
                return (
                  <label
                    key={cond}
                    className={`min-h-[48px] px-4 py-2 rounded-[16px] border-2 flex items-center gap-2.5 cursor-pointer ${
                      checked
                        ? 'bg-[#DDF3F1] dark:bg-[#116A67] border-[#0B6E6B] dark:border-[#7CE3DD] text-[#0B6E6B] dark:text-[#FFF7EE] font-bold'
                        : 'bg-white dark:bg-[#094644] border-[#D1D5DB] dark:border-[#DDF3F1]/25 text-[#1F2937] dark:text-[#FFF7EE]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setCondicionesSeleccionadas((prev) =>
                          prev.includes(cond) ? prev.filter((x) => x !== cond) : [...prev, cond]
                        )
                      }
                      className="w-5 h-5 accent-[#0B6E6B] dark:accent-[#FF7A59]"
                    />
                    <span className="text-sm sm:text-base">{cond}</span>
                  </label>
                );
              })}
            </div>
            <div className="mt-3">
              <label
                htmlFor="det-condicion-libre"
                className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5"
              >
                {isPet ? 'Otro dato de carácter o cuidado' : 'Otra condición o detalle'}
              </label>
              <input
                id="det-condicion-libre"
                type="text"
                value={condicionTextoLibre}
                onChange={(e) => setCondicionTextoLibre(e.target.value)}
                placeholder={isPet ? 'Ej. Necesita correa o se asusta con perros grandes' : 'Ej. Usa gafas, sensibilidad al ruido fuerte'}
                className="tq-input"
              />
            </div>
          </div>

          <div>
            <label htmlFor="det-instrucciones" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
              {isPet ? 'Cómo acercarte o calmar a tu mascota' : 'Instrucciones de cómo ayudar o calmar a la persona'}
            </label>
            <textarea
              id="det-instrucciones"
              rows={3}
              value={instruccionesAyuda}
              onChange={(e) => setInstruccionesAyuda(e.target.value)}
              className="tq-textarea"
            />
          </div>

          <div>
            <label htmlFor="det-notas" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
              Notas importantes
            </label>
            <input
              id="det-notas"
              type="text"
              value={notasImportantes}
              onChange={(e) => setNotasImportantes(e.target.value)}
              className="tq-input"
            />
          </div>

          {/* Campos privados */}
          <div className="pt-4 border-t border-[#DDF3F1] dark:border-[#DDF3F1]/20 space-y-3">
            <p className="text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD] flex items-center gap-1.5">
              <Lock className="w-4 h-4" aria-hidden="true" />
              Datos privados por defecto (solo para tu familia)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="det-direccion" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                  Dirección de residencia
                </label>
                <input
                  id="det-direccion"
                  type="text"
                  value={direccionResidencia}
                  onChange={(e) => setDireccionResidencia(e.target.value)}
                  className="tq-input"
                />
              </div>
              <div>
                <label htmlFor="det-documento" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                  {isPet ? 'Número de microchip o registro' : 'Número de documento'}
                </label>
                <input
                  id="det-documento"
                  type="text"
                  value={numeroDocumento}
                  onChange={(e) => setNumeroDocumento(e.target.value)}
                  className="tq-input"
                />
              </div>
            </div>
            <div>
              <label htmlFor="det-info-adicional" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                Información adicional privada
              </label>
              <input
                id="det-info-adicional"
                type="text"
                value={informacionAdicional}
                onChange={(e) => setInformacionAdicional(e.target.value)}
                className="tq-input"
              />
            </div>
          </div>

          {/* Contactos */}
          <div className="pt-4 border-t border-[#DDF3F1] dark:border-[#DDF3F1]/20 space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <p className="text-lg font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                Contactos familiares (1 a 4)
              </p>
              {contactos.length < 4 && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    setContactos((prev) => [
                      ...prev,
                      {
                        id: `cnt_${Date.now()}`,
                        nombre: '',
                        parentesco: '',
                        telefono: '',
                        whatsapp: '',
                        prioridad: prev.length + 1,
                      },
                    ])
                  }
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Agregar contacto
                </Button>
              )}
            </div>

            {contactos.map((c, idx) => (
              <div key={c.id} className="rounded-[20px] bg-[#FFF7EE] dark:bg-[#094644] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold text-[#0B6E6B] dark:text-[#7CE3DD] tabular-nums">
                    Prioridad #{idx + 1}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`Subir prioridad del contacto ${idx + 1}`}
                      disabled={idx === 0}
                      onClick={() => {
                        const copy = [...contactos];
                        [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                        setContactos(copy);
                      }}
                      className="min-h-[48px] min-w-[48px] rounded-full bg-white dark:bg-[#0B524F] border border-[#D1D5DB] dark:border-[#DDF3F1]/30 text-[#1F2937] dark:text-[#FFF7EE] flex items-center justify-center disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowUp className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Bajar prioridad del contacto ${idx + 1}`}
                      disabled={idx === contactos.length - 1}
                      onClick={() => {
                        const copy = [...contactos];
                        [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                        setContactos(copy);
                      }}
                      className="min-h-[48px] min-w-[48px] rounded-full bg-white dark:bg-[#0B524F] border border-[#D1D5DB] dark:border-[#DDF3F1]/30 text-[#1F2937] dark:text-[#FFF7EE] flex items-center justify-center disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowDown className="w-4 h-4" aria-hidden="true" />
                    </button>
                    {contactos.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Quitar contacto ${idx + 1}`}
                        onClick={() =>
                          setContactos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="min-h-[48px] min-w-[48px] rounded-full bg-[#FDE4E6] text-[#A3222D] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor={`cnt-nom-${idx}`} className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">
                      Nombre
                    </label>
                    <input
                      id={`cnt-nom-${idx}`}
                      type="text"
                      value={c.nombre}
                      onChange={(e) =>
                        setContactos((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, nombre: e.target.value } : x))
                        )
                      }
                      placeholder="Nombre"
                      className="tq-input"
                    />
                  </div>
                  <div>
                    <label htmlFor={`cnt-par-${idx}`} className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">
                      Parentesco
                    </label>
                    <input
                      id={`cnt-par-${idx}`}
                      type="text"
                      value={c.parentesco}
                      onChange={(e) =>
                        setContactos((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, parentesco: e.target.value } : x
                          )
                        )
                      }
                      placeholder="Parentesco"
                      className="tq-input"
                    />
                  </div>
                  <div>
                    <label htmlFor={`cnt-tel-${idx}`} className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">
                      Teléfono
                    </label>
                    <input
                      id={`cnt-tel-${idx}`}
                      type="tel"
                      value={c.telefono}
                      onChange={(e) =>
                        setContactos((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, telefono: e.target.value } : x))
                        )
                      }
                      placeholder="Teléfono"
                      className="tq-input tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor={`cnt-wa-${idx}`} className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">
                      WhatsApp (con 57)
                    </label>
                    <input
                      id={`cnt-wa-${idx}`}
                      type="tel"
                      value={c.whatsapp}
                      onChange={(e) =>
                        setContactos((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, whatsapp: e.target.value } : x))
                        )
                      }
                      placeholder="WhatsApp (ej. 57300...)"
                      className="tq-input tabular-nums"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <Button type="submit" variant="primary" size="lg" fullWidth>
            Guardar cambios
          </Button>
        </form>
      )}

      {/* TAB 2: Privacidad (interruptores Público / Privado junto a cada campo) */}
      {tab === 'privacidad' && (
        <section className="tq-card p-6 sm:p-8 space-y-3">
          <div className="mb-4">
            <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
              Tú decides qué se muestra
            </h2>
            <p className="text-sm sm:text-base text-[#6B7280] dark:text-[#CBEAE7] mt-1">
              Los cambios se aplican al instante. Lo que quede en <strong className="dark:text-[#FFF7EE]">Privado</strong> jamás viaja a la página pública.
            </p>
          </div>

          <PrivacyToggle
            label={isPet ? 'Nombre de la mascota' : 'Nombre completo'}
            description={nombreCompleto}
            isPublic={visibilidad.nombreCompleto}
            onChange={(v) => handleToggleVisibility('nombreCompleto', v)}
          />
          <PrivacyToggle
            label="Apodo"
            description={apodo || 'No especificado'}
            isPublic={visibilidad.apodo}
            onChange={(v) => handleToggleVisibility('apodo', v)}
          />
          {isPet && (
            <PrivacyToggle
              label="Especie, raza y señas"
              description={[especieMascota, razaColor].filter(Boolean).join(' · ') || 'Sin definir'}
              isPublic={visibilidad.especieRaza}
              onChange={(v) => handleToggleVisibility('especieRaza', v)}
            />
          )}
          <PrivacyToggle
            label="Foto o avatar"
            isPublic={visibilidad.foto}
            onChange={(v) => handleToggleVisibility('foto', v)}
          />
          <PrivacyToggle
            label="Edad"
            isPublic={visibilidad.fechaNacimiento}
            onChange={(v) => handleToggleVisibility('fechaNacimiento', v)}
          />
          <PrivacyToggle
            label="Ciudad"
            description={ciudad}
            isPublic={visibilidad.ciudad}
            onChange={(v) => handleToggleVisibility('ciudad', v)}
          />
          {!isPet && (
            <PrivacyToggle
              label="Tipo de sangre"
              description={tipoSangre}
              isPublic={visibilidad.tipoSangre}
              onChange={(v) => handleToggleVisibility('tipoSangre', v)}
            />
          )}
          <PrivacyToggle
            label={isPet ? 'Alergias o alimentación especial' : 'Alergias'}
            description={alergias || 'Sin registro'}
            isPublic={visibilidad.alergias}
            onChange={(v) => handleToggleVisibility('alergias', v)}
          />
          <PrivacyToggle
            label={isPet ? 'Medicamentos o vacunas' : 'Medicamentos'}
            description={medicamentos || 'Sin registro'}
            isPublic={visibilidad.medicamentos}
            onChange={(v) => handleToggleVisibility('medicamentos', v)}
          />
          <PrivacyToggle
            label={isPet ? 'Carácter y cuidados' : 'Condiciones o discapacidad'}
            isPublic={visibilidad.condiciones}
            onChange={(v) => handleToggleVisibility('condiciones', v)}
          />
          <PrivacyToggle
            label={isPet ? 'Veterinaria o seguro pet' : 'EPS o seguro'}
            description={epsSeguro || 'Sin registro'}
            isPublic={visibilidad.epsSeguro}
            onChange={(v) => handleToggleVisibility('epsSeguro', v)}
          />
          <PrivacyToggle
            label={isPet ? 'Cómo acercarte o calmarla' : 'Instrucciones de ayuda'}
            isPublic={visibilidad.instruccionesAyuda}
            onChange={(v) => handleToggleVisibility('instruccionesAyuda', v)}
          />
          <PrivacyToggle
            label="Notas importantes"
            isPublic={visibilidad.notasImportantes}
            onChange={(v) => handleToggleVisibility('notasImportantes', v)}
          />
          <PrivacyToggle
            label="Contactos familiares"
            isPublic={visibilidad.contactos}
            onChange={(v) => handleToggleVisibility('contactos', v)}
          />
          <PrivacyToggle
            label="Dirección de residencia"
            description={direccionResidencia || 'No ingresada'}
            isPublic={visibilidad.direccionResidencia}
            onChange={(v) => handleToggleVisibility('direccionResidencia', v)}
            recommendedPrivate
          />
          <PrivacyToggle
            label={isPet ? 'Número de microchip o registro' : 'Número de documento'}
            description={numeroDocumento || 'No ingresado'}
            isPublic={visibilidad.numeroDocumento}
            onChange={(v) => handleToggleVisibility('numeroDocumento', v)}
            recommendedPrivate
          />
          <PrivacyToggle
            label="Información adicional"
            description={informacionAdicional || 'No ingresada'}
            isPublic={visibilidad.informacionAdicional}
            onChange={(v) => handleToggleVisibility('informacionAdicional', v)}
            recommendedPrivate
          />
        </section>
      )}

      {/* TAB 3: Escaneos */}
      {tab === 'escaneos' && (
        <section className="tq-card p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <History className="w-6 h-6 text-[#0B6E6B] dark:text-[#7CE3DD]" aria-hidden="true" />
              <div>
                <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                  Historial de escaneos
                </h2>
                <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7]">
                  La ubicación aproximada solo aparece cuando quien escaneó presionó &ldquo;Avisar a la familia mi ubicación&rdquo;.
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              onClick={() => onOpenPublicProfile(bracelet.codigoPublico)}
            >
              Probar escaneo
            </Button>
          </div>

          {scanLogs.length === 0 ? (
            <div className="rounded-[16px] bg-[#FFF7EE] dark:bg-[#094644] p-6 text-center text-base text-[#6B7280] dark:text-[#CBEAE7]">
              Aún no hay escaneos registrados para esta pulsera.
            </div>
          ) : (
            <div className="divide-y divide-[#DDF3F1] dark:divide-[#DDF3F1]/15">
              {scanLogs.map((log) => (
                <div
                  key={log.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <p className="font-extrabold text-[#1F2937] dark:text-[#FFF7EE] tabular-nums">
                      {new Date(log.fechaHora).toLocaleString('es-CO', {
                        dateStyle: 'full',
                        timeStyle: 'short',
                      })}
                    </p>
                    <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7]">
                      Dispositivo: {log.agenteUsuario}
                    </p>
                    {log.ubicacionAproximada ? (
                      <div className="space-y-0.5">
                        <a
                          href={`https://maps.google.com/?q=${log.ubicacionAproximada.lat},${log.ubicacionAproximada.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-start gap-1.5 text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD] hover:underline"
                        >
                          <MapPin className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>
                            {log.ubicacionAproximada.direccion
                              ? `${log.ubicacionAproximada.direccion} · Abrir en mapa`
                              : `Ver ubicación aproximada (${log.ubicacionAproximada.lat}, ${log.ubicacionAproximada.lng})`}
                          </span>
                        </a>
                        {log.ubicacionAproximada.direccion && (
                          <p className="text-xs text-[#6B7280] dark:text-[#CBEAE7] tabular-nums">
                            Coordenadas: {log.ubicacionAproximada.lat}, {log.ubicacionAproximada.lng}
                            {log.ubicacionAproximada.fuente === 'red' ? ' · Aproximada por red' : ' · GPS'}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7]">
                        Sin ubicación autorizada en este escaneo
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={buildWhatsAppScanShareUrl({
                        phone: user.notificationPreferences?.whatsappAvisos || user.telefono,
                        personName: profile.nombreCompleto,
                        fechaHoraIso: log.fechaHora,
                        modoPerdido: profile.modoPerdido,
                        ubicacion: log.ubicacionAproximada,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[48px] px-4 rounded-full bg-[#0B6E6B] hover:bg-[#095C5A] dark:bg-[#DDF3F1] dark:hover:bg-[#CBEAE7] text-white dark:text-[#073C3A] text-sm font-bold inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4" aria-hidden="true" />
                      WhatsApp
                    </a>
                    <a
                      href={buildMailtoScanAlertUrl({
                        email: user.notificationPreferences?.emailAvisos || user.correo,
                        personName: profile.nombreCompleto,
                        fechaHoraIso: log.fechaHora,
                        modoPerdido: profile.modoPerdido,
                        ubicacion: log.ubicacionAproximada,
                      })}
                      className="min-h-[48px] px-4 rounded-full bg-white dark:bg-transparent border-2 border-[#0B6E6B] dark:border-[#DDF3F1] text-[#0B6E6B] dark:text-[#FFF7EE] text-sm font-bold inline-flex items-center gap-1.5"
                    >
                      <Mail className="w-4 h-4" aria-hidden="true" />
                      Correo
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 4: Pulsera (QR, Co-administradores, Desactivar con confirmación, Reemplazar, Eliminar) */}
      {tab === 'pulsera' && (
        <section className="space-y-5">
          {/* Código QR (siempre con fondo blanco para lectura segura) */}
          <div className="tq-card p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6">
            <div className="w-44 h-44 rounded-[20px] bg-white flex items-center justify-center p-3 shrink-0 shadow-sm">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`Código QR TQUiDO de ${profile.nombreCompleto}`}
                  className="w-full h-full object-contain rounded-[12px]"
                />
              ) : (
                <QrCode className="w-16 h-16 text-[#0B6E6B]" aria-hidden="true" />
              )}
            </div>

            <div className="flex-1 space-y-3 text-center sm:text-left">
              <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                Código QR de la pulsera
              </h2>
              <p className="text-sm text-[#1F2937] dark:text-[#FFF7EE] break-all font-mono bg-[#DDF3F1]/70 dark:bg-[#116A67] px-3.5 py-2.5 rounded-[12px]">
                {publicUrl}
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                <Button variant="primary" onClick={handleDownloadQr} disabled={!qrDataUrl}>
                  <Download className="w-4 h-4" aria-hidden="true" />
                  Descargar QR
                </Button>
                <Button variant="secondary" onClick={handleCopyPublicUrl}>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  {copiedLink ? 'Enlace copiado' : 'Copiar enlace'}
                </Button>
              </div>
            </div>
          </div>

          {/* Co-administradores */}
          <div className="tq-card p-6 sm:p-8 space-y-6">
            <div className="flex items-start gap-3">
              <Users className="w-6 h-6 text-[#0B6E6B] dark:text-[#7CE3DD] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                  Co-administradores de esta pulsera ({coAdmins.length})
                </h2>
                <p className="text-sm sm:text-base text-[#6B7280] dark:text-[#CBEAE7]">
                  Invita a tu pareja, hijos o cuidadores para que también reciban avisos, editen la ficha o activen el modo perdido.
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {coAdmins.map((item) => (
                <div
                  key={item.membership.id}
                  className="p-4 rounded-[16px] bg-[#FFF7EE] dark:bg-[#094644] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">{item.user.nombre}</p>
                    <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7]">
                      {item.user.correo} ·{' '}
                      <span className="font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">
                        {item.membership.permiso === 'propietario'
                          ? 'Propietario principal'
                          : 'Co-administrador'}
                      </span>
                    </p>
                  </div>

                  {permiso === 'propietario' && item.membership.permiso === 'co-administrador' && (
                    <Button
                      variant="secondary"
                      onClick={async () => {
                        await removeCoAdminAccess(profile.id, item.membership.id);
                        await refreshDetail(false);
                        flashSaved('Co-administrador removido.');
                      }}
                    >
                      Quitar acceso
                    </Button>
                  )}
                </div>
              ))}

              {invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="p-4 rounded-[16px] bg-[#DDF3F1]/60 dark:bg-[#116A67] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                      {inv.nombreInvitado} (Invitación pendiente)
                    </p>
                    <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7]">
                      {inv.invitedEmail} · Se activará al ingresar con este correo
                    </p>
                  </div>
                  {permiso === 'propietario' && (
                    <Button
                      variant="secondary"
                      onClick={async () => {
                        await cancelCoAdminInvitation(profile.id, inv.id);
                        await refreshDetail(false);
                        flashSaved('Invitación cancelada.');
                      }}
                    >
                      Cancelar
                    </Button>
                  )}
                </div>
              ))}
            </div>

            {permiso === 'propietario' && (
              <form onSubmit={handleInviteCoAdmin} className="pt-4 border-t border-[#DDF3F1] dark:border-[#DDF3F1]/20 space-y-4">
                <p className="font-extrabold text-[#1F2937] dark:text-[#FFF7EE] flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-[#0B6E6B] dark:text-[#7CE3DD]" aria-hidden="true" />
                  Invitar a otro familiar
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="coadmin-name" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">
                      Nombre del familiar
                    </label>
                    <input
                      id="coadmin-name"
                      type="text"
                      value={coName}
                      onChange={(e) => setCoName(e.target.value)}
                      placeholder="Nombre completo"
                      className="tq-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="coadmin-email" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">
                      Correo electrónico
                    </label>
                    <input
                      id="coadmin-email"
                      type="email"
                      value={coEmail}
                      onChange={(e) => setCoEmail(e.target.value)}
                      placeholder="familiar@correo.com"
                      className="tq-input"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit" variant="primary">
                    Enviar invitación
                  </Button>
                </div>

                {coInviteFeedback && (
                  <p className="text-sm font-bold text-[#14633F] bg-[#DCF5E8] px-4 py-2.5 rounded-[16px]">
                    {coInviteFeedback}
                  </p>
                )}
              </form>
            )}
          </div>

          {/* Desactivar / Reactivar con confirmación clara */}
          <div className="tq-card p-6 sm:p-8 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-lg font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                  {isDeactivated ? 'Pulsera desactivada' : 'Desactivar pulsera temporalmente'}
                </h3>
                <p className="text-sm sm:text-base text-[#6B7280] dark:text-[#CBEAE7]">
                  {isDeactivated
                    ? 'Al escanear este QR actualmente se muestra un mensaje neutro sin datos.'
                    : 'Si la pulsera se extravió, desactívala de inmediato para que el QR deje de mostrar la ficha.'}
                </p>
              </div>
              {isDeactivated ? (
                <Button
                  variant="primary"
                  onClick={async () => {
                    await setBraceletActiveStateForUser(bracelet.id, 'activa');
                    await refreshDetail(false);
                    flashSaved('Pulsera reactivada correctamente.');
                  }}
                >
                  Reactivar pulsera
                </Button>
              ) : !confirmDeactivate ? (
                <Button variant="danger" onClick={() => setConfirmDeactivate(true)}>
                  Desactivar pulsera
                </Button>
              ) : null}
            </div>

            {!isDeactivated && confirmDeactivate && (
              <div className="rounded-[16px] bg-[#FDE4E6] dark:bg-[#4E161D] border border-transparent dark:border-[#FFB3B9]/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm font-bold text-[#A3222D] dark:text-[#FFE3E6]">
                  ¿Desactivar esta pulsera? El QR dejará de mostrar datos. Puedes reemplazarlo cuando quieras.
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="danger"
                    onClick={async () => {
                      await setBraceletActiveStateForUser(bracelet.id, 'desactivada');
                      setConfirmDeactivate(false);
                      await refreshDetail(false);
                      flashSaved('Pulsera desactivada. El QR ya no muestra datos.');
                    }}
                  >
                    Sí, desactivar
                  </Button>
                  <Button variant="secondary" onClick={() => setConfirmDeactivate(false)}>
                    Cancelar
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Reemplazar QR perdido (con confirmación clara) */}
          <div className="tq-card p-6 sm:p-8 space-y-4">
            <div className="flex items-start gap-3">
              <RefreshCw className="w-6 h-6 text-[#0B6E6B] dark:text-[#7CE3DD] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h3 className="text-lg font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                  Reemplazar por una pulsera nueva
                </h3>
                <p className="text-sm sm:text-base text-[#6B7280] dark:text-[#CBEAE7]">
                  Si perdiste la pulsera física o quieres cambiar de código, trasladamos toda esta ficha, historial y co-administradores a un QR nuevo y anulamos el anterior para siempre.
                </p>
              </div>
            </div>

            {availableReplacements.length === 0 ? (
              <div className="rounded-[16px] bg-[#FFF7EE] dark:bg-[#094644] border border-[#0B6E6B]/15 dark:border-[#DDF3F1]/20 p-4 text-sm text-[#6B7280] dark:text-[#CBEAE7]">
                No tienes otro código QR asignado disponible para reemplazo. Cuando el equipo administrador asigne una nueva pulsera o plaquita a tu cuenta, podrás trasladar esta ficha aquí (mientras tanto, puedes seguir editando la información o desactivar este QR).
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-3">
                <select
                  value={replacementChoice}
                  onChange={(e) => setReplacementChoice(e.target.value)}
                  aria-label="Seleccionar código asignado para reemplazo"
                  className="tq-input flex-1"
                >
                  {availableReplacements.map((b) => (
                    <option
                      key={b.id}
                      value={b.codigoPublico}
                      className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]"
                    >
                      QR asignado: {b.codigoPublico} · ID: {b.id}
                    </option>
                  ))}
                </select>
                {!confirmReplace && (
                  <Button variant="coral" onClick={() => setConfirmReplace(true)}>
                    Reemplazar QR
                  </Button>
                )}
              </div>
            )}

            {confirmReplace && availableReplacements.length > 0 && (
              <div className="rounded-[16px] bg-[#FFF1CC] dark:bg-[#4B3507] border border-transparent dark:border-[#FFC857]/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm font-bold text-[#7A5200] dark:text-[#FFF1CC]">
                  ¿Confirmas el reemplazo? Trasladaremos toda la ficha al nuevo QR y este código anterior dejará de funcionar para siempre.
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="coral" onClick={handleReplaceBracelet}>
                    Sí, reemplazar QR
                  </Button>
                  <Button variant="secondary" onClick={() => setConfirmReplace(false)}>
                    Cancelar
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Derecho de supresión Ley 1581 */}
          {permiso === 'propietario' && (
            <div className="tq-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                  Eliminar ficha permanentemente
                </p>
                <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7]">
                  Cumplimiento Ley 1581 de 2012: borra los datos de esta persona y desactiva el QR.
                </p>
              </div>
              {!confirmDeleteProfile ? (
                <Button variant="secondary" onClick={() => setConfirmDeleteProfile(true)}>
                  <Trash2 className="w-4 h-4 text-[#B42331] dark:text-[#FFB3B9]" aria-hidden="true" />
                  Eliminar ficha
                </Button>
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    variant="danger"
                    onClick={async () => {
                      await deleteProfileAndBracelet(profile.id);
                      onBackToPanel();
                    }}
                  >
                    Confirmar borrado
                  </Button>
                  <Button variant="secondary" onClick={() => setConfirmDeleteProfile(false)}>
                    Cancelar
                  </Button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Toasts en esquina inferior */}
      {savedNotice && (
        <Toast
          type="success"
          message={savedNotice}
          onClose={() => setSavedNotice('')}
          className="bottom-6"
        />
      )}

      {errorMsg && (
        <Toast
          type="error"
          message={errorMsg}
          onClose={() => setErrorMsg('')}
          className="bottom-6"
        />
      )}
    </main>
  );
};
