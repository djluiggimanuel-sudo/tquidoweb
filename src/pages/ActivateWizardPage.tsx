import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Heart,
  PawPrint,
  Plus,
  QrCode,
  ShieldCheck,
  Trash2,
  Upload,
  User as UserIcon,
} from 'lucide-react';
import { PersonAvatar } from '../components/illustrations/FamilyIllustrations';
import { AssignedQrPreview } from '../components/ui/AssignedQrPreview';
import { Button } from '../components/ui/Button';
import { PrivacyToggle } from '../components/ui/PrivacyToggle';
import { TquidoLoader } from '../components/ui/TquidoLoader';
import { TquidoSymbol } from '../components/ui/TquidoLogo';
import { useTheme } from '../hooks/useTheme';
import {
  activateBraceletForUser,
  buildPublicProfileProjection,
  getAvailableUnactivatedBracelets,
  validateUnactivatedCode,
} from '../services/braceletService';
import {
  AvatarPreset,
  Bracelet,
  EmergencyContact,
  FieldVisibilityMap,
  Profile,
  ProfileFieldKey,
  ProfileSubjectType,
  User,
} from '../types/domain';
import { compressProfilePhoto } from '../utils/imageCompression';

interface ActivateWizardPageProps {
  user: User;
  initialCode?: string | null;
  onCancel: () => void;
  onActivated: (braceletId: string, codigoPublico: string) => void;
  onOpenPrivacy: () => void;
}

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

const DEFAULT_VISIBILITY: FieldVisibilityMap = {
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
};

interface WizardDraft {
  step: number;
  codigoPublico: string;
  tipoPerfil?: ProfileSubjectType;
  especieMascota?: string;
  razaColor?: string;
  nombreCompleto: string;
  apodo: string;
  avatarPreset: AvatarPreset;
  fechaNacimiento: string;
  ciudad: string;
  tipoSangre: string;
  alergias: string;
  medicamentos: string;
  condicionesSeleccionadas: string[];
  condicionTextoLibre: string;
  epsSeguro: string;
  instruccionesAyuda: string;
  notasImportantes: string;
  direccionResidencia: string;
  numeroDocumento: string;
  informacionAdicional: string;
  contactos: EmergencyContact[];
  visibilidad: FieldVisibilityMap;
}

export const ActivateWizardPage: React.FC<ActivateWizardPageProps> = ({
  user,
  initialCode,
  onCancel,
  onActivated,
  onOpenPrivacy,
}) => {
  const { isDark } = useTheme();
  const draftKey = `tquido_activate_draft_${user.id}`;

  const readSavedDraft = (): Partial<WizardDraft> | null => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return null;
      return JSON.parse(raw) as Partial<WizardDraft>;
    } catch {
      return null;
    }
  };

  const savedDraft = readSavedDraft();

  const [availableBracelets, setAvailableBracelets] = useState<Bracelet[]>([]);
  const [loadingBracelets, setLoadingBracelets] = useState(true);
  const [step, setStep] = useState<number>(savedDraft?.step || 1);
  const [codigoPublico, setCodigoPublico] = useState(
    initialCode || savedDraft?.codigoPublico || ''
  );
  const [submitting, setSubmitting] = useState(false);

  // Paso 1: ¿Quién llevará la pulsera o plaquita?
  const [tipoPerfil, setTipoPerfil] = useState<ProfileSubjectType>(
    savedDraft?.tipoPerfil || 'persona'
  );
  const [especieMascota, setEspecieMascota] = useState(savedDraft?.especieMascota || 'Perro');
  const [razaColor, setRazaColor] = useState(savedDraft?.razaColor || '');
  const [nombreCompleto, setNombreCompleto] = useState(savedDraft?.nombreCompleto || '');
  const [apodo, setApodo] = useState(savedDraft?.apodo || '');
  const [avatarPreset, setAvatarPreset] = useState<AvatarPreset>(
    savedDraft?.avatarPreset || 'general'
  );
  const [fotoUrl, setFotoUrl] = useState<string | undefined>(undefined);
  const [fechaNacimiento, setFechaNacimiento] = useState(savedDraft?.fechaNacimiento || '');
  const [ciudad, setCiudad] = useState(savedDraft?.ciudad || '');

  // Paso 2: Salud y cuidados
  const [tipoSangre, setTipoSangre] = useState(savedDraft?.tipoSangre || 'O+');
  const [alergias, setAlergias] = useState(savedDraft?.alergias || '');
  const [medicamentos, setMedicamentos] = useState(savedDraft?.medicamentos || '');
  const [condicionesSeleccionadas, setCondicionesSeleccionadas] = useState<string[]>(
    savedDraft?.condicionesSeleccionadas || []
  );
  const [condicionTextoLibre, setCondicionTextoLibre] = useState(
    savedDraft?.condicionTextoLibre || ''
  );
  const [epsSeguro, setEpsSeguro] = useState(savedDraft?.epsSeguro || '');
  const [instruccionesAyuda, setInstruccionesAyuda] = useState(
    savedDraft?.instruccionesAyuda || ''
  );
  const [notasImportantes, setNotasImportantes] = useState(savedDraft?.notasImportantes || '');
  const [direccionResidencia, setDireccionResidencia] = useState(
    savedDraft?.direccionResidencia || ''
  );
  const [numeroDocumento, setNumeroDocumento] = useState(savedDraft?.numeroDocumento || '');
  const [informacionAdicional, setInformacionAdicional] = useState(
    savedDraft?.informacionAdicional || ''
  );

  // Paso 3: ¿A quién llamamos?
  const [contactos, setContactos] = useState<EmergencyContact[]>(
    savedDraft?.contactos && savedDraft.contactos.length > 0
      ? savedDraft.contactos
      : [
          {
            id: 'cnt_new_1',
            nombre: user.nombre,
            parentesco: 'Familiar responsable',
            telefono: user.telefono.replace(/^\+57\s*/, ''),
            whatsapp: user.telefono.replace(/\D/g, '').startsWith('57')
              ? user.telefono.replace(/\D/g, '')
              : `57${user.telefono.replace(/\D/g, '')}`,
            prioridad: 1,
          },
        ]
  );

  // Paso 4: ¿Qué se muestra?
  const [visibilidad, setVisibilidad] = useState<FieldVisibilityMap>({
    ...DEFAULT_VISIBILITY,
    ...savedDraft?.visibilidad,
  });

  // Paso 5: ¡Todo listo!
  const [sensitiveConsent, setSensitiveConsent] = useState(false);
  const [error, setError] = useState('');
  const [photoStatus, setPhotoStatus] = useState('');
  const [celebrationTarget, setCelebrationTarget] = useState<{
    braceletId: string;
    codigoPublico: string;
    personName: string;
    isPet: boolean;
  } | null>(null);

  const isPet = tipoPerfil === 'mascota';

  const handleSelectSubjectType = (nextType: ProfileSubjectType) => {
    setTipoPerfil(nextType);
    if (nextType === 'mascota') {
      if (!PET_PRESET_IDS.includes(avatarPreset)) {
        setAvatarPreset(especieMascota === 'Gato' ? 'gato' : especieMascota === 'Otra mascota' ? 'mascota' : 'perro');
      }
      if (tipoSangre === 'O+') {
        setTipoSangre('No especificado');
      }
    } else if (PET_PRESET_IDS.includes(avatarPreset)) {
      setAvatarPreset('general');
    }
  };

  useEffect(() => {
    if (initialCode) {
      setCodigoPublico(initialCode);
      setStep(1);
    }
  }, [initialCode]);

  useEffect(() => {
    setLoadingBracelets(true);
    getAvailableUnactivatedBracelets()
      .then((list) => {
        setAvailableBracelets(list);
        const preferred = initialCode || savedDraft?.codigoPublico || '';
        const matchesAssigned = list.some((b) => b.codigoPublico === preferred);
        setCodigoPublico(matchesAssigned ? preferred : list[0]?.codigoPublico || '');
      })
      .catch(() => {
        setAvailableBracelets([]);
        setCodigoPublico('');
      })
      .finally(() => {
        setLoadingBracelets(false);
      });
  }, [initialCode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Guardar avance automáticamente en localStorage
  useEffect(() => {
    if (celebrationTarget) return;
    try {
      const payload: WizardDraft = {
        step,
        codigoPublico,
        tipoPerfil,
        especieMascota,
        razaColor,
        nombreCompleto,
        apodo,
        avatarPreset,
        fechaNacimiento,
        ciudad,
        tipoSangre,
        alergias,
        medicamentos,
        condicionesSeleccionadas,
        condicionTextoLibre,
        epsSeguro,
        instruccionesAyuda,
        notasImportantes,
        direccionResidencia,
        numeroDocumento,
        informacionAdicional,
        contactos,
        visibilidad,
      };
      localStorage.setItem(draftKey, JSON.stringify(payload));
    } catch {
      // Ignorar si almacenamiento local no está disponible
    }
  }, [
    draftKey,
    celebrationTarget,
    step,
    codigoPublico,
    tipoPerfil,
    especieMascota,
    razaColor,
    nombreCompleto,
    apodo,
    avatarPreset,
    fechaNacimiento,
    ciudad,
    tipoSangre,
    alergias,
    medicamentos,
    condicionesSeleccionadas,
    condicionTextoLibre,
    epsSeguro,
    instruccionesAyuda,
    notasImportantes,
    direccionResidencia,
    numeroDocumento,
    informacionAdicional,
    contactos,
    visibilidad,
  ]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setPhotoStatus('Optimizando foto...');
    try {
      const compressed = await compressProfilePhoto(file);
      setFotoUrl(compressed);
      setPhotoStatus('Foto optimizada y lista.');
    } catch (err) {
      setPhotoStatus('');
      setError(err instanceof Error ? err.message : 'No pudimos cargar esa foto.');
    }
  };

  const toggleCondition = (cond: string) => {
    setCondicionesSeleccionadas((prev) =>
      prev.includes(cond) ? prev.filter((c) => c !== cond) : [...prev, cond]
    );
  };

  const addContact = () => {
    if (contactos.length >= 4) return;
    setContactos((prev) => [
      ...prev,
      {
        id: `cnt_new_${Date.now()}`,
        nombre: '',
        parentesco: '',
        telefono: '',
        whatsapp: '',
        prioridad: prev.length + 1,
      },
    ]);
  };

  const updateContact = (index: number, patch: Partial<EmergencyContact>) => {
    setContactos((prev) =>
      prev.map((c, idx) => (idx === index ? { ...c, ...patch } : c))
    );
  };

  const moveContact = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= contactos.length) return;
    const copy = [...contactos];
    const temp = copy[index];
    copy[index] = copy[target];
    copy[target] = temp;
    setContactos(copy.map((c, i) => ({ ...c, prioridad: i + 1 })));
  };

  const removeContact = (index: number) => {
    if (contactos.length <= 1) return;
    setContactos((prev) =>
      prev.filter((_, i) => i !== index).map((c, i) => ({ ...c, prioridad: i + 1 }))
    );
  };

  const setFieldVisibility = (key: ProfileFieldKey, value: boolean) => {
    setVisibilidad((prev) => ({ ...prev, [key]: value }));
  };

  const validateCurrentStep = async (): Promise<boolean> => {
    setError('');
    if (step === 1) {
      const codeCheck = await validateUnactivatedCode(codigoPublico);
      if (!codeCheck.ok) {
        setError(codeCheck.message);
        return false;
      }
      if (nombreCompleto.trim().length < 2) {
        setError(
          isPet
            ? 'Escribe el nombre de tu mascota.'
            : 'Escribe el nombre completo de la persona que usará la pulsera.'
        );
        return false;
      }
      if (!fechaNacimiento) {
        setError(
          isPet
            ? 'Indica la fecha aproximada de nacimiento de tu mascota para mostrar su edad.'
            : 'Indica la fecha de nacimiento para calcular la edad.'
        );
        return false;
      }
      if (ciudad.trim().length < 2) {
        setError('Escribe la ciudad o municipio en Colombia.');
        return false;
      }
    }

    if (step === 3) {
      if (contactos.length < 1) {
        setError('Debes agregar al menos 1 contacto familiar.');
        return false;
      }
      for (const c of contactos) {
        if (!c.nombre.trim() || !c.parentesco.trim() || c.telefono.replace(/\D/g, '').length < 7) {
          setError('Completa nombre, parentesco y teléfono válido en todos tus contactos.');
          return false;
        }
      }
    }

    return true;
  };

  const handleNext = async () => {
    setSubmitting(true);
    try {
      const ok = await validateCurrentStep();
      if (!ok) return;
      setStep((s) => Math.min(5, s + 1));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos validar el código de la pulsera.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrev = () => {
    setError('');
    setStep((s) => Math.max(1, s - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const buildDraftProfile = (): Omit<Profile, 'id' | 'braceletId'> => ({
    tipoPerfil,
    especieMascota: isPet ? especieMascota.trim() || 'Perro' : undefined,
    razaColor: isPet ? razaColor.trim() : undefined,
    nombreCompleto: nombreCompleto.trim(),
    apodo: apodo.trim(),
    fotoUrl,
    avatarPreset,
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
    contactos: contactos.map((c, idx) => ({
      ...c,
      prioridad: idx + 1,
      whatsapp: c.whatsapp.trim() || `57${c.telefono.replace(/\D/g, '')}`,
    })),
    direccionResidencia: direccionResidencia.trim(),
    numeroDocumento: numeroDocumento.trim(),
    informacionAdicional: informacionAdicional.trim(),
    visibilidad,
    modoPerdido: false,
    mensajePerdido: '',
  });

  const handleConfirmActivation = async () => {
    setError('');
    if (!sensitiveConsent) {
      setError(
        'Por favor marca la casilla de autorización expresa para guardar los datos de esta ficha (Ley 1581).'
      );
      return;
    }
    setSubmitting(true);
    try {
      const { bracelet } = await activateBraceletForUser(codigoPublico, buildDraftProfile());
      try {
        localStorage.removeItem(draftKey);
      } catch {
        // Ignorar
      }
      setCelebrationTarget({
        braceletId: bracelet.id,
        codigoPublico: bracelet.codigoPublico,
        personName: apodo.trim() || nombreCompleto.trim(),
        isPet,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No fue posible activar el QR.');
    } finally {
      setSubmitting(false);
    }
  };

  // Cierre con animación suave de corazón (Sección 5)
  if (celebrationTarget) {
    return (
      <main className="max-w-xl mx-auto px-4 sm:px-6 py-14">
        <section className="tq-card p-8 sm:p-10 text-center space-y-6">
          <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
            <TquidoSymbol size={88} ring={isDark ? '#FFFFFF' : '#0E9F9A'} />
            <span className="absolute -top-1 -right-1 w-9 h-9 rounded-full bg-[#FF7A59] text-white flex items-center justify-center shadow-sm tq-heart-soft">
              <Heart className="w-5 h-5 fill-current" aria-hidden="true" />
            </span>
          </div>

          <div className="space-y-2.5">
            <p className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#DCF5E8] text-[#14633F] text-sm font-bold">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              {celebrationTarget.isPet ? 'Plaquita TQUiDO activa' : 'Pulsera TQUiDO activa'}
            </p>
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-[#1F2937] dark:text-[#FFF7EE] text-balance leading-[1.2]">
              ¡Todo listo! Ya cuidamos a {celebrationTarget.personName}.
            </h1>
            <p className="text-base text-[#6B7280] dark:text-[#CBEAE7] leading-[1.6]">
              {celebrationTarget.isPet
                ? 'Si alguien escanea la plaquita de su collar ahora mismo, verá solo los datos que marcaste como públicos y podrá llamarte con un toque.'
                : 'Si alguien escanea la pulsera ahora mismo, verá solo los datos que marcaste como públicos y podrá llamarte con un toque.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Button
              variant="primary"
              size="lg"
              onClick={() =>
                onActivated(celebrationTarget.braceletId, celebrationTarget.codigoPublico)
              }
            >
              Ver ficha y código QR
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </Button>
          </div>
        </section>
      </main>
    );
  }

  const previewPublic =
    step === 5
      ? buildPublicProfileProjection({
          id: 'preview',
          braceletId: 'preview',
          ...buildDraftProfile(),
        })
      : null;

  const stepLabels = [
    '¿Quién llevará este QR?',
    isPet ? 'Cuidados y carácter' : 'Salud y cuidados',
    '¿A quién llamamos?',
    '¿Qué se muestra?',
    '¡Todo listo!',
  ];

  const activeAvatarPresets = isPet ? PET_AVATAR_PRESETS : HUMAN_AVATAR_PRESETS;
  const activeConditions = isPet ? PET_CONDITIONS : COMMON_CONDITIONS;

  if (loadingBracelets) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <TquidoLoader />
      </main>
    );
  }

  if (availableBracelets.length === 0) {
    return (
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <Button variant="secondary" onClick={onCancel}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Volver al panel
        </Button>

        <section className="tq-card p-8 sm:p-10 text-center space-y-5">
          <div className="w-16 h-16 mx-auto rounded-full bg-[#DDF3F1] dark:bg-[#116A67] text-[#0B6E6B] dark:text-[#7CE3DD] flex items-center justify-center">
            <QrCode className="w-8 h-8" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
              No tienes códigos QR asignados pendientes
            </h1>
            <p className="text-base text-[#6B7280] dark:text-[#CBEAE7]">
              Solo el equipo administrador asigna códigos QR a tu cuenta. Cuando tengas una pulsera o plaquita asignada, aparecerá aquí para completar su ficha; tus fichas activas sí puedes editarlas cuando lo necesites desde tu panel.
            </p>
          </div>
          <div className="pt-2">
            <Button variant="primary" size="lg" onClick={onCancel}>
              Volver al panel familiar
            </Button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 pt-8 pb-32 sm:py-10 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Button variant="secondary" onClick={onCancel}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Volver al panel
        </Button>
        <div className="text-right">
          <span className="text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD] tabular-nums block">
            Paso {step} de 5
          </span>
          <span className="text-xs text-[#6B7280] dark:text-[#CBEAE7]">Avance guardado automáticamente</span>
        </div>
      </div>

      {/* Barra de progreso turquesa */}
      <section className="tq-card p-5 sm:p-6 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
            {stepLabels[step - 1]}
          </h1>
          <span className="text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD] tabular-nums">
            {Math.round((step / 5) * 100)}%
          </span>
        </div>
        <div
          className="w-full h-3.5 rounded-full bg-[#DDF3F1] dark:bg-[#094644] overflow-hidden"
          role="progressbar"
          aria-valuenow={step}
          aria-valuemin={1}
          aria-valuemax={5}
        >
          <div
            className="h-full bg-[#0E9F9A] dark:bg-[#7CE3DD] rounded-full transition-all duration-200"
            style={{ width: `${(step / 5) * 100}%` }}
          />
        </div>
        <ol className="hidden sm:grid grid-cols-5 gap-2 pt-1 text-xs font-bold">
          {stepLabels.map((lbl, idx) => {
            const num = idx + 1;
            const current = num === step;
            const done = num < step;
            return (
              <li
                key={lbl}
                className={`truncate ${
                  current
                    ? 'text-[#0B6E6B] dark:text-[#FFF7EE]'
                    : done
                      ? 'text-[#0E9F9A] dark:text-[#7CE3DD]'
                      : 'text-[#6B7280] dark:text-[#CBEAE7]/65'
                }`}
              >
                <span className="tabular-nums">{num}.</span> {lbl}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="tq-card p-6 sm:p-8 space-y-6">
        {/* PASO 1: ¿Quién llevará la pulsera o plaquita? */}
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <p className="text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-2">
                ¿Para quién es esta pulsera o plaquita?
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleSelectSubjectType('persona')}
                  aria-pressed={!isPet}
                  className={`min-h-[56px] px-4 py-3 rounded-[16px] border-2 flex items-center gap-3 text-left font-bold cursor-pointer transition-colors ${
                    !isPet
                      ? 'border-[#0B6E6B] dark:border-[#FF7A59] bg-[#DDF3F1] dark:bg-[#116A67] text-[#0B6E6B] dark:text-[#FFF7EE]'
                      : 'border-[#E5E7EB] dark:border-[#DDF3F1]/25 bg-white dark:bg-[#094644] text-[#1F2937] dark:text-[#FFF7EE] hover:bg-[#FFF7EE] dark:hover:bg-[#116A67]/70'
                  }`}
                >
                  <span className="w-10 h-10 rounded-[12px] bg-white dark:bg-[#073C3A] text-[#0B6E6B] dark:text-[#7CE3DD] flex items-center justify-center shrink-0">
                    <UserIcon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-base font-extrabold">Persona</span>
                    <span className="block text-xs font-semibold opacity-80">
                      Pulsera para niños, mayores o deportistas
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectSubjectType('mascota')}
                  aria-pressed={isPet}
                  className={`min-h-[56px] px-4 py-3 rounded-[16px] border-2 flex items-center gap-3 text-left font-bold cursor-pointer transition-colors ${
                    isPet
                      ? 'border-[#0B6E6B] dark:border-[#FF7A59] bg-[#DDF3F1] dark:bg-[#116A67] text-[#0B6E6B] dark:text-[#FFF7EE]'
                      : 'border-[#E5E7EB] dark:border-[#DDF3F1]/25 bg-white dark:bg-[#094644] text-[#1F2937] dark:text-[#FFF7EE] hover:bg-[#FFF7EE] dark:hover:bg-[#116A67]/70'
                  }`}
                >
                  <span className="w-10 h-10 rounded-[12px] bg-white dark:bg-[#073C3A] text-[#0B6E6B] dark:text-[#7CE3DD] flex items-center justify-center shrink-0">
                    <PawPrint className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-base font-extrabold">Mascota</span>
                    <span className="block text-xs font-semibold opacity-80">
                      Plaquita QR para collar de perro o gato
                    </span>
                  </span>
                </button>
              </div>
            </div>

            <div className="rounded-[16px] bg-[#DDF3F1]/75 dark:bg-[#116A67] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="flex items-center gap-2 text-sm sm:text-base font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">
                  <QrCode className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {isPet
                      ? 'Código QR asignado para tu mascota'
                      : 'Código QR asignado a tu cuenta'}
                  </span>
                </p>
                <span className="text-xs font-bold text-[#6B7280] dark:text-[#CBEAE7]">
                  Asignado por TQUiDO
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {availableBracelets.map((b) => {
                  const isPicked = codigoPublico.trim() === b.codigoPublico;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setCodigoPublico(b.codigoPublico)}
                      className={`min-h-[48px] p-3.5 rounded-[16px] border-2 text-left flex items-center gap-3 transition-colors cursor-pointer ${
                        isPicked
                          ? 'bg-white dark:bg-[#073C3A] border-[#0B6E6B] dark:border-[#FF7A59] shadow-sm'
                          : 'bg-white/75 dark:bg-[#094644] border-[#0B6E6B]/20 dark:border-[#DDF3F1]/20 hover:border-[#0B6E6B] dark:hover:border-[#FF7A59]/70'
                      }`}
                    >
                      <AssignedQrPreview
                        codigoPublico={b.codigoPublico}
                        personName={`QR ${b.codigoPublico}`}
                        sizeClass="w-16 h-16"
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="font-mono font-extrabold text-sm text-[#1F2937] dark:text-[#FFF7EE] break-all">
                          {b.codigoPublico}
                        </p>
                        <p className="text-xs font-mono text-[#6B7280] dark:text-[#CBEAE7] truncate">
                          ID: {b.id}
                        </p>
                        <p className="text-xs text-[#6B7280] dark:text-[#CBEAE7] truncate">
                          {b.lote}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-[16px] bg-[#FFF7EE] dark:bg-[#094644]">
              <PersonAvatar
                nombre={nombreCompleto || (isPet ? 'Mi mascota' : 'Nueva persona')}
                fotoUrl={fotoUrl}
                preset={avatarPreset}
                size="lg"
              />
              <div className="flex-1 space-y-2 text-center sm:text-left">
                <p className="font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                  Foto o avatar ilustrado
                </p>
                <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7]">
                  Si subes una foto, la optimizamos automáticamente para que abra rápido con datos móviles.
                </p>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <label className="min-h-[48px] px-5 rounded-full bg-white dark:bg-[#0B524F] border-2 border-[#0B6E6B] dark:border-[#DDF3F1] text-sm font-bold text-[#0B6E6B] dark:text-[#FFF7EE] inline-flex items-center gap-2 cursor-pointer hover:bg-[#DDF3F1]/60 dark:hover:bg-[#116A67]">
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>Subir foto</span>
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
                      onClick={() => {
                        setFotoUrl(undefined);
                        setPhotoStatus('');
                      }}
                      className="min-h-[48px] px-4 rounded-full text-sm font-bold text-[#A3222D] bg-[#FDE4E6] cursor-pointer"
                    >
                      Quitar foto
                    </button>
                  )}
                </div>
                {photoStatus && <p className="text-sm font-bold text-[#14633F] dark:text-[#7CE3DD]">{photoStatus}</p>}
              </div>
            </div>

            {!fotoUrl && (
              <div>
                <p className="text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-2">
                  O elige un avatar amigable:
                </p>
                <div className={`grid gap-2.5 ${isPet ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
                  {activeAvatarPresets.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setAvatarPreset(p.id)}
                      className={`p-3 rounded-[16px] border-2 text-sm font-bold flex flex-col items-center gap-1.5 cursor-pointer transition-colors ${
                        avatarPreset === p.id
                          ? 'border-[#0B6E6B] dark:border-[#FF7A59] bg-[#DDF3F1] dark:bg-[#116A67] text-[#0B6E6B] dark:text-[#FFF7EE]'
                          : 'border-[#E5E7EB] dark:border-[#DDF3F1]/20 bg-white dark:bg-[#094644] text-[#1F2937] dark:text-[#FFF7EE] hover:bg-[#FFF7EE] dark:hover:bg-[#116A67]/70'
                      }`}
                    >
                      <PersonAvatar preset={p.id} size="md" />
                      <span>{p.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isPet && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="wiz-species" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                    Especie *
                  </label>
                  <select
                    id="wiz-species"
                    value={especieMascota}
                    onChange={(e) => {
                      const val = e.target.value;
                      setEspecieMascota(val);
                      if (val === 'Gato') setAvatarPreset('gato');
                      else if (val === 'Perro') setAvatarPreset('perro');
                      else setAvatarPreset('mascota');
                    }}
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
                  <label htmlFor="wiz-breed" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                    Raza, color o señas particulares
                  </label>
                  <input
                    id="wiz-breed"
                    type="text"
                    value={razaColor}
                    onChange={(e) => setRazaColor(e.target.value)}
                    placeholder="Ej. Criollo dorado, mancha blanca en el pecho"
                    className="tq-input"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="wiz-name" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                  {isPet ? 'Nombre de la mascota *' : 'Nombre completo *'}
                </label>
                <input
                  id="wiz-name"
                  type="text"
                  value={nombreCompleto}
                  onChange={(e) => setNombreCompleto(e.target.value)}
                  placeholder={isPet ? 'Ej. Milo o Luna' : 'Ej. Lucía Ramírez'}
                  className="tq-input"
                />
              </div>

              <div>
                <label htmlFor="wiz-nick" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                  {isPet ? 'Cómo responde cuando lo llamas (apodo)' : 'Cómo le gusta que le llamen (apodo)'}
                </label>
                <input
                  id="wiz-nick"
                  type="text"
                  value={apodo}
                  onChange={(e) => setApodo(e.target.value)}
                  placeholder={isPet ? 'Ej. Milito o Gordis' : 'Ej. Luci o Abuelita Lu'}
                  className="tq-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="wiz-birth" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                  {isPet ? 'Fecha de nacimiento aproximada *' : 'Fecha de nacimiento (para mostrar edad) *'}
                </label>
                <input
                  id="wiz-birth"
                  type="date"
                  value={fechaNacimiento}
                  onChange={(e) => setFechaNacimiento(e.target.value)}
                  className="tq-input tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="wiz-city" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                  Ciudad o municipio *
                </label>
                <input
                  id="wiz-city"
                  type="text"
                  value={ciudad}
                  onChange={(e) => setCiudad(e.target.value)}
                  placeholder="Ej. Cali, Valle del Cauca"
                  className="tq-input"
                />
              </div>
            </div>
          </div>
        )}

        {/* PASO 2: Salud y cuidados */}
        {step === 2 && (
          <div className="space-y-5">
            <p className="text-sm sm:text-base text-[#6B7280] dark:text-[#CBEAE7]">
              {isPet
                ? 'Completa solo lo que ayude a quien encuentre a tu mascota. En el paso 4 decidirás qué datos son públicos y cuáles quedan privados.'
                : 'Completa solo lo que consideres útil si necesita ayuda. En el paso 4 decidirás qué datos son públicos y cuáles quedan privados.'}
            </p>

            <div className={`grid grid-cols-1 ${isPet ? '' : 'sm:grid-cols-2'} gap-4`}>
              {!isPet && (
                <div>
                  <label htmlFor="wiz-blood" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                    Tipo de sangre
                  </label>
                  <select
                    id="wiz-blood"
                    value={tipoSangre}
                    onChange={(e) => setTipoSangre(e.target.value)}
                    className="tq-input"
                  >
                    {BLOOD_TYPES.map((bt) => (
                      <option key={bt} value={bt} className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                        {bt}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="wiz-eps" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                  {isPet ? 'Veterinaria de confianza o seguro pet' : 'EPS o seguro'}
                </label>
                <input
                  id="wiz-eps"
                  type="text"
                  value={epsSeguro}
                  onChange={(e) => setEpsSeguro(e.target.value)}
                  placeholder={isPet ? 'Ej. Clínica Veterinaria Huellas / Seguro Pet' : 'Ej. Sura EPS, Sanitas, Nueva EPS'}
                  className="tq-input"
                />
              </div>
            </div>

            <div>
              <p className="text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-2">
                {isPet ? 'Carácter y cuidados importantes (opcional)' : 'Discapacidad o condición importante (opcional)'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {activeConditions.map((cond) => {
                  const active = condicionesSeleccionadas.includes(cond);
                  return (
                    <label
                      key={cond}
                      className={`min-h-[48px] px-4 py-2.5 rounded-[16px] border-2 flex items-center gap-3 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#DDF3F1] dark:bg-[#116A67] border-[#0B6E6B] dark:border-[#7CE3DD] text-[#0B6E6B] dark:text-[#FFF7EE] font-bold'
                          : 'bg-white dark:bg-[#094644] border-[#D1D5DB] dark:border-[#DDF3F1]/25 text-[#1F2937] dark:text-[#FFF7EE]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => toggleCondition(cond)}
                        className="w-5 h-5 accent-[#0B6E6B] dark:accent-[#FF7A59] rounded"
                      />
                      <span className="text-sm sm:text-base">{cond}</span>
                    </label>
                  );
                })}
              </div>
              <div className="mt-3">
                <label htmlFor="wiz-cond-extra" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                  {isPet ? 'Otro dato de carácter o salud (opcional)' : 'Otra condición o detalle (opcional)'}
                </label>
                <input
                  id="wiz-cond-extra"
                  type="text"
                  value={condicionTextoLibre}
                  onChange={(e) => setCondicionTextoLibre(e.target.value)}
                  placeholder={isPet ? 'Ej. No se lleva bien con gatos o requiere arnés' : 'Ej. Diabetes tipo 1 o uso de marcapasos'}
                  className="tq-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="wiz-allergies" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                  {isPet ? 'Alergias o alimentación especial' : 'Alergias'}
                </label>
                <input
                  id="wiz-allergies"
                  type="text"
                  value={alergias}
                  onChange={(e) => setAlergias(e.target.value)}
                  placeholder={isPet ? 'Ej. No darle pollo ni huesos' : 'Ej. Penicilina, maní, picaduras'}
                  className="tq-input"
                />
              </div>

              <div>
                <label htmlFor="wiz-meds" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                  {isPet ? 'Medicamentos o vacunas' : 'Medicamentos actuales'}
                </label>
                <input
                  id="wiz-meds"
                  type="text"
                  value={medicamentos}
                  onChange={(e) => setMedicamentos(e.target.value)}
                  placeholder={isPet ? 'Ej. Antialérgico diario o vacuna antirrábica vigente' : 'Ej. Losartán 50 mg'}
                  className="tq-input"
                />
              </div>
            </div>

            <div>
              <label htmlFor="wiz-help" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                {isPet ? 'Cómo acercarte o calmar a tu mascota' : 'Instrucciones de cómo ayudar o calmar a la persona'}
              </label>
              <textarea
                id="wiz-help"
                rows={3}
                value={instruccionesAyuda}
                onChange={(e) => setInstruccionesAyuda(e.target.value)}
                placeholder={
                  isPet
                    ? 'Ej. Agacharte despacio, llamarlo por su nombre y ofrecerle agua mientras llegamos.'
                    : 'Ej. Hablarle despacio, ofrecerle agua y esperar en un sitio tranquilo mientras llaman.'
                }
                className="tq-textarea"
              />
            </div>

            <div>
              <label htmlFor="wiz-notes" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                Notas importantes
              </label>
              <input
                id="wiz-notes"
                type="text"
                value={notasImportantes}
                onChange={(e) => setNotasImportantes(e.target.value)}
                placeholder={isPet ? 'Ej. Se asusta con motos o perros grandes' : 'Ej. No habla cuando está asustado'}
                className="tq-input"
              />
            </div>

            <div className="pt-4 border-t border-[#DDF3F1] dark:border-[#DDF3F1]/20 space-y-3">
              <p className="text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">
                Datos privados por defecto (solo visibles para tu familia)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="wiz-addr" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                    Dirección de residencia
                  </label>
                  <input
                    id="wiz-addr"
                    type="text"
                    value={direccionResidencia}
                    onChange={(e) => setDireccionResidencia(e.target.value)}
                    placeholder="Privado por defecto"
                    className="tq-input"
                  />
                </div>
                <div>
                  <label htmlFor="wiz-doc" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                    {isPet ? 'Número de microchip o registro' : 'Número de documento'}
                  </label>
                  <input
                    id="wiz-doc"
                    type="text"
                    value={numeroDocumento}
                    onChange={(e) => setNumeroDocumento(e.target.value)}
                    placeholder={isPet ? 'Número de microchip (privado)' : 'CC / TI / RC (privado)'}
                    className="tq-input"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="wiz-extra" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                  Información adicional privada
                </label>
                <input
                  id="wiz-extra"
                  type="text"
                  value={informacionAdicional}
                  onChange={(e) => setInformacionAdicional(e.target.value)}
                  placeholder={isPet ? 'Ej. Guardería, paseador o notas internas' : 'Ej. Colegio, ruta o notas internas familiares'}
                  className="tq-input"
                />
              </div>
            </div>
          </div>
        )}

        {/* PASO 3: ¿A quién llamamos? */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <p className="text-sm sm:text-base text-[#6B7280] dark:text-[#CBEAE7]">
                Agrega entre 1 y 4 contactos en orden de prioridad. El primero saldrá destacado.
              </p>
              {contactos.length < 4 && (
                <Button variant="secondary" onClick={addContact}>
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Agregar contacto
                </Button>
              )}
            </div>

            <div className="space-y-4">
              {contactos.map((c, idx) => (
                <div
                  key={c.id}
                  className="rounded-[20px] bg-[#FFF7EE] dark:bg-[#094644] p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-sm sm:text-base text-[#0B6E6B] dark:text-[#7CE3DD] tabular-nums">
                      Prioridad #{idx + 1}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => moveContact(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Subir prioridad"
                        className="min-h-[48px] min-w-[48px] rounded-full bg-white dark:bg-[#0B524F] border border-[#D1D5DB] dark:border-[#DDF3F1]/30 text-[#1F2937] dark:text-[#FFF7EE] flex items-center justify-center disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveContact(idx, 1)}
                        disabled={idx === contactos.length - 1}
                        aria-label="Bajar prioridad"
                        className="min-h-[48px] min-w-[48px] rounded-full bg-white dark:bg-[#0B524F] border border-[#D1D5DB] dark:border-[#DDF3F1]/30 text-[#1F2937] dark:text-[#FFF7EE] flex items-center justify-center disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      {contactos.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeContact(idx)}
                          aria-label="Quitar contacto"
                          className="min-h-[48px] min-w-[48px] rounded-full bg-[#FDE4E6] text-[#A3222D] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor={`wiz-cnt-nom-${idx}`} className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">
                        Nombre completo *
                      </label>
                      <input
                        id={`wiz-cnt-nom-${idx}`}
                        type="text"
                        value={c.nombre}
                        onChange={(e) => updateContact(idx, { nombre: e.target.value })}
                        placeholder="Ej. Carolina Gómez"
                        className="tq-input"
                      />
                    </div>
                    <div>
                      <label htmlFor={`wiz-cnt-par-${idx}`} className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">
                        Parentesco *
                      </label>
                      <input
                        id={`wiz-cnt-par-${idx}`}
                        type="text"
                        value={c.parentesco}
                        onChange={(e) => updateContact(idx, { parentesco: e.target.value })}
                        placeholder="Ej. Mamá, Hijo, Esposa"
                        className="tq-input"
                      />
                    </div>
                    <div>
                      <label htmlFor={`wiz-cnt-tel-${idx}`} className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">
                        Teléfono para llamar *
                      </label>
                      <input
                        id={`wiz-cnt-tel-${idx}`}
                        type="tel"
                        value={c.telefono}
                        onChange={(e) => updateContact(idx, { telefono: e.target.value })}
                        placeholder="3004128890"
                        className="tq-input tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor={`wiz-cnt-wa-${idx}`} className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">
                        Número WhatsApp (con 57)
                      </label>
                      <input
                        id={`wiz-cnt-wa-${idx}`}
                        type="tel"
                        value={c.whatsapp}
                        onChange={(e) => updateContact(idx, { whatsapp: e.target.value })}
                        placeholder="573004128890"
                        className="tq-input tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* PASO 4: ¿Qué se muestra? */}
        {step === 4 && (
          <div className="space-y-3">
            <p className="text-sm sm:text-base text-[#6B7280] dark:text-[#CBEAE7] mb-2">
              Lo que marques como <strong className="dark:text-[#FFF7EE]">Privado</strong> jamás viajará a la página pública del QR.
            </p>
            <PrivacyToggle
              label={isPet ? 'Nombre de la mascota' : 'Nombre completo'}
              description={nombreCompleto || 'Sin definir'}
              isPublic={visibilidad.nombreCompleto}
              onChange={(val) => setFieldVisibility('nombreCompleto', val)}
            />
            <PrivacyToggle
              label={isPet ? 'Apodo' : 'Apodo (cómo le gusta que le llamen)'}
              description={apodo || 'Sin apodo'}
              isPublic={visibilidad.apodo}
              onChange={(val) => setFieldVisibility('apodo', val)}
            />
            {isPet && (
              <PrivacyToggle
                label="Especie, raza y señas"
                description={[especieMascota, razaColor].filter(Boolean).join(' · ') || 'Sin definir'}
                isPublic={visibilidad.especieRaza}
                onChange={(val) => setFieldVisibility('especieRaza', val)}
              />
            )}
            <PrivacyToggle
              label="Foto o avatar"
              isPublic={visibilidad.foto}
              onChange={(val) => setFieldVisibility('foto', val)}
            />
            <PrivacyToggle
              label="Edad (calculada desde fecha de nacimiento)"
              isPublic={visibilidad.fechaNacimiento}
              onChange={(val) => setFieldVisibility('fechaNacimiento', val)}
            />
            <PrivacyToggle
              label="Ciudad"
              description={ciudad || 'Sin definir'}
              isPublic={visibilidad.ciudad}
              onChange={(val) => setFieldVisibility('ciudad', val)}
            />
            {!isPet && (
              <PrivacyToggle
                label="Tipo de sangre"
                description={tipoSangre}
                isPublic={visibilidad.tipoSangre}
                onChange={(val) => setFieldVisibility('tipoSangre', val)}
              />
            )}
            <PrivacyToggle
              label={isPet ? 'Alergias o alimentación especial' : 'Alergias'}
              description={alergias || 'Sin alergias registradas'}
              isPublic={visibilidad.alergias}
              onChange={(val) => setFieldVisibility('alergias', val)}
            />
            <PrivacyToggle
              label={isPet ? 'Medicamentos o vacunas' : 'Medicamentos'}
              description={medicamentos || 'Sin medicamentos'}
              isPublic={visibilidad.medicamentos}
              onChange={(val) => setFieldVisibility('medicamentos', val)}
            />
            <PrivacyToggle
              label={isPet ? 'Carácter y cuidados' : 'Condiciones o discapacidad'}
              description={[...condicionesSeleccionadas, condicionTextoLibre].filter(Boolean).join(', ') || 'Ninguna'}
              isPublic={visibilidad.condiciones}
              onChange={(val) => setFieldVisibility('condiciones', val)}
            />
            <PrivacyToggle
              label={isPet ? 'Veterinaria o seguro pet' : 'EPS o seguro'}
              description={epsSeguro || 'Sin registro'}
              isPublic={visibilidad.epsSeguro}
              onChange={(val) => setFieldVisibility('epsSeguro', val)}
            />
            <PrivacyToggle
              label={isPet ? 'Cómo acercarte o calmarla' : 'Instrucciones de cómo ayudar o calmar'}
              description={instruccionesAyuda || 'Sin instrucciones'}
              isPublic={visibilidad.instruccionesAyuda}
              onChange={(val) => setFieldVisibility('instruccionesAyuda', val)}
            />
            <PrivacyToggle
              label="Contactos de emergencia"
              description={`${contactos.length} contacto(s) en prioridad`}
              isPublic={visibilidad.contactos}
              onChange={(val) => setFieldVisibility('contactos', val)}
            />
            <PrivacyToggle
              label="Dirección de residencia"
              description={direccionResidencia || 'No ingresada'}
              isPublic={visibilidad.direccionResidencia}
              onChange={(val) => setFieldVisibility('direccionResidencia', val)}
              recommendedPrivate
            />
            <PrivacyToggle
              label={isPet ? 'Número de microchip o registro' : 'Número de documento'}
              description={numeroDocumento || 'No ingresado'}
              isPublic={visibilidad.numeroDocumento}
              onChange={(val) => setFieldVisibility('numeroDocumento', val)}
              recommendedPrivate
            />
            <PrivacyToggle
              label="Información adicional"
              description={informacionAdicional || 'No ingresada'}
              isPublic={visibilidad.informacionAdicional}
              onChange={(val) => setFieldVisibility('informacionAdicional', val)}
              recommendedPrivate
            />
          </div>
        )}

        {/* PASO 5: ¡Todo listo! */}
        {step === 5 && previewPublic && (
          <div className="space-y-6">
            <div className="rounded-[20px] bg-[#DDF3F1]/70 dark:bg-[#116A67] p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                <span>
                  {isPet
                    ? 'Así verá la ficha pública quien escanee la plaquita TQUiDO'
                    : 'Así verá la ficha pública quien escanee la pulsera TQUiDO'}
                </span>
              </div>

              <div className="bg-white dark:bg-[#0B524F] rounded-[20px] p-5 space-y-4 shadow-sm">
                <div className="flex items-center gap-4">
                  <PersonAvatar
                    nombre={previewPublic.nombreCompleto || previewPublic.apodo}
                    fotoUrl={previewPublic.fotoUrl}
                    preset={previewPublic.avatarPreset}
                    size="lg"
                  />
                  <div>
                    <p className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                      {isPet
                        ? `Hola, soy ${previewPublic.apodo || previewPublic.nombreCompleto || 'Tu mascota'}`
                        : `Soy ${previewPublic.apodo || previewPublic.nombreCompleto || 'Tu familiar'}`}
                    </p>
                    <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7] font-semibold">
                      {[
                        isPet ? previewPublic.especieMascota : null,
                        isPet ? previewPublic.razaColor : null,
                        previewPublic.edad !== undefined ? `${previewPublic.edad} años` : null,
                        previewPublic.ciudad,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Sin datos de identidad públicos'}
                    </p>
                  </div>
                </div>

                {previewPublic.contactos.length > 0 && (
                  <div className="text-sm text-[#1F2937] dark:text-[#FFF7EE] space-y-1">
                    <p className="font-extrabold">Contactos visibles:</p>
                    {previewPublic.contactos.map((c) => (
                      <p key={c.id}>
                        • {c.nombre} ({c.parentesco}) — {c.telefono}
                      </p>
                    ))}
                  </div>
                )}

                <div className="text-sm text-[#1F2937] dark:text-[#FFF7EE] space-y-1">
                  {!isPet && previewPublic.tipoSangre && (
                    <p>• Tipo de sangre: {previewPublic.tipoSangre}</p>
                  )}
                  {previewPublic.alergias && (
                    <p>• {isPet ? 'Alergias o alimentación' : 'Alergias'}: {previewPublic.alergias}</p>
                  )}
                  {previewPublic.condiciones && previewPublic.condiciones.length > 0 && (
                    <p>• {isPet ? 'Carácter y cuidados' : 'Condiciones'}: {previewPublic.condiciones.join(', ')}</p>
                  )}
                  {previewPublic.instruccionesAyuda && (
                    <p>• {isPet ? 'Cómo acercarte' : 'Cómo ayudar'}: {previewPublic.instruccionesAyuda}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Casilla expresa para datos sensibles (no premarcada) */}
            <div className="rounded-[16px] bg-[#DDF3F1]/70 dark:bg-[#116A67] p-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sensitiveConsent}
                  onChange={(e) => setSensitiveConsent(e.target.checked)}
                  className="mt-1 w-5 h-5 rounded accent-[#0B6E6B] dark:accent-[#FF7A59] shrink-0 cursor-pointer"
                />
                <span className="text-sm text-[#1F2937] dark:text-[#FFF7EE] leading-relaxed">
                  {isPet
                    ? 'Confirmo la autorización expresa para tratar y mostrar mis datos de contacto y la ficha de mi mascota (Ley 1581 de 2012).'
                    : 'Confirmo la autorización expresa para tratar y mostrar los datos sensibles seleccionados en esta ficha (Ley 1581 de 2012). Si la persona es menor de edad o cuenta con tutor, confirmo que soy su representante legal.'}{' '}
                  <button
                    type="button"
                    onClick={onOpenPrivacy}
                    className="font-bold text-[#0B6E6B] dark:text-[#7CE3DD] underline cursor-pointer"
                  >
                    Ver política
                  </button>
                </span>
              </label>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-[16px] bg-[#FDE4E6] px-4 py-3 text-sm font-bold text-[#A3222D]"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Controles fijos abajo en móvil, integrados en escritorio */}
        <div className="fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#062F2D]/95 backdrop-blur-md border-t border-[#DDF3F1] dark:border-[#DDF3F1]/20 px-4 py-3 sm:static sm:bg-transparent sm:dark:bg-transparent sm:border-t sm:border-[#DDF3F1] sm:dark:border-[#DDF3F1]/20 sm:p-0 sm:pt-5 flex items-center justify-between gap-3">
          {step > 1 ? (
            <Button variant="secondary" size="lg" onClick={handlePrev} className="flex-1 sm:flex-initial">
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Atrás
            </Button>
          ) : (
            <div className="hidden sm:block" />
          )}

          {step < 5 ? (
            <Button
              variant="primary"
              size="lg"
              onClick={handleNext}
              disabled={submitting}
              className="flex-1 sm:flex-initial"
            >
              {submitting ? 'Validando...' : 'Continuar'}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Button>
          ) : (
            <Button
              variant="primary"
              size="lg"
              onClick={handleConfirmActivation}
              disabled={submitting}
              className="flex-1 sm:flex-initial"
            >
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              {submitting ? 'Activando...' : isPet ? 'Activar plaquita' : 'Activar pulsera'}
            </Button>
          )}
        </div>
      </section>
    </main>
  );
};
