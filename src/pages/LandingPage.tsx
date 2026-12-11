import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  EyeOff,
  HeartHandshake,
  Lock,
  Moon,
  PhoneCall,
  QrCode,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import heroFamilyPhoto from '../assets/images/hero_tquido_family_1796655282820.jpg';
import ninosPhoto from '../assets/images/foto_ninos_tquido_1796655283441.jpg';
import abuelosPhoto from '../assets/images/foto_abuelos_tquido_1796655284181.jpg';
import cuidadoPhoto from '../assets/images/foto_cuidado_tquido_1796655282688.jpg';
import deportePhoto from '../assets/images/foto_deporte_tquido_1796655284255.jpg';
import motoPhoto from '../assets/images/foto_moto_tquido_1796655284197.jpg';
import mascotasPhoto from '../assets/images/foto_mascotas_tquido_1796660486328.jpg';
import paso1Photo from '../assets/images/paso_01_activar_qr_1796949133440.jpg';
import paso2Photo from '../assets/images/paso_02_privacidad_ficha_1796949133831.jpg';
import paso3Photo from '../assets/images/paso_03_escaneo_alerta_1796949134784.jpg';
import { AudienceIllustration } from '../components/illustrations/FamilyIllustrations';
import { BraceletColorChoice } from '../components/modals/ActionModals';
import { Button } from '../components/ui/Button';
import { ScrollReveal, useScrollParallax } from '../components/ui/ScrollReveal';
import { TquidoLogo } from '../components/ui/TquidoLogo';
import { useTheme } from '../hooks/useTheme';

interface LandingPageProps {
  onOpenBuyModal: (color?: BraceletColorChoice) => void;
  onNavigatePrivacy: () => void;
}

const FAQ_ITEMS = [
  {
    q: '¿Necesito una app para escanear?',
    a: 'No. Quien encuentre a tu familiar solo abre la cámara de cualquier celular y apunta al código QR de la pulsera. La ficha pública se abre de inmediato en el navegador.',
  },
  {
    q: '¿Quién ve los datos?',
    a: 'Solo se muestran los campos que tú marques como públicos. La dirección de residencia, el número de documento y cualquier dato privado nunca viajan a la página pública.',
  },
  {
    q: '¿Rastrea la ubicación?',
    a: 'No. TQUiDO no es un rastreador GPS. Únicamente si la persona que escanea la pulsera toca el botón opcional y da permiso en su navegador, se registra una ubicación aproximada para avisar a la familia.',
  },
  {
    q: '¿Qué pasa si pierdo la pulsera?',
    a: 'Puedes desactivarla al instante desde tu panel familiar para que el código QR deje de mostrar datos, y reemplazarla por una pulsera nueva cuando quieras.',
  },
  {
    q: '¿Sirve para adultos mayores?',
    a: 'Sí. Está pensada para ser clara y fácil de leer, con botones grandes y espacio para indicar cómo hablarles con calma, su EPS y el contacto directo de su familia.',
  },
  {
    q: '¿Sirve también para mascotas?',
    a: 'Sí. Funciona igual con una plaquita QR en el collar o arnés de tu perro o gato. Quien lo encuentre escanea el código con su celular, ve su carácter, alergias o veterinaria y te llama o escribe por WhatsApp al instante.',
  },
  {
    q: '¿Es un dispositivo médico?',
    a: 'No. TQUiDO es informativo: ayuda a identificar a quien lleva la pulsera o plaquita y a contactar rápido a su familia, pero no reemplaza la atención médica ni veterinaria ni es un dispositivo médico.',
  },
];

const BRACELET_COLORS: {
  name: BraceletColorChoice;
  title: string;
  bandHex: string;
  price: string;
  note: string;
}[] = [
  {
    name: 'Turquesa',
    title: 'Turquesa TQUiDO',
    bandHex: '#0E9F9A',
    price: '$49.000 COP',
    note: 'Clásica y muy visible',
  },
  {
    name: 'Coral',
    title: 'Coral cálido',
    bandHex: '#FF7A59',
    price: '$49.000 COP',
    note: 'Alegre y fácil de reconocer',
  },
  {
    name: 'Amarillo',
    title: 'Amarillo sol',
    bandHex: '#FFC857',
    price: '$49.000 COP',
    note: 'Alta visibilidad en salidas',
  },
  {
    name: 'Tinta',
    title: 'Tinta oscuro',
    bandHex: '#1F2937',
    price: '$49.000 COP',
    note: 'Sobria para moto y deporte',
  },
];

interface AudienceCardItem {
  kind: 'ninos' | 'abuelos' | 'discapacidad' | 'deportistas' | 'motociclistas' | 'mascotas';
  title: string;
  description: string;
  photo: string;
  photoAlt: string;
}

const AUDIENCE_ITEMS: AudienceCardItem[] = [
  {
    kind: 'ninos',
    title: 'Niños y niñas',
    description:
      'Para salidas escolares, parques o paseos. Si se separan un momento, cualquier adulto llama a casa cerquita y sin enredos.',
    photo: ninosPhoto,
    photoAlt: 'Niña sonriendo en un parque soleado mientras usa su pulsera turquesa TQUiDO con código QR',
  },
  {
    kind: 'abuelos',
    title: 'Adultos mayores y pérdida de memoria',
    description:
      'Si salen a caminar y se desorientan, la ficha explica con cariño cómo calmarlos, su EPS y quién responde por ellos para volver a casa.',
    photo: abuelosPhoto,
    photoAlt: 'Abuelo sonriendo en un jardín soleado con su pulsera turquesa TQUiDO en la muñeca',
  },
  {
    kind: 'discapacidad',
    title: 'Personas con autismo o discapacidad',
    description:
      'Comparte instrucciones sencillas de apoyo (como evitar ruidos fuertes o hablar despacio) y cuidados importantes.',
    photo: cuidadoPhoto,
    photoAlt: 'Manos de un familiar sosteniendo con cariño la mano de su ser querido que lleva la pulsera TQUiDO',
  },
  {
    kind: 'deportistas',
    title: 'Deportistas y viajeros',
    description:
      'Si sales a correr, montar en bici o viajar sin el celular a la mano, tu contacto familiar y cuidados viajan contigo.',
    photo: deportePhoto,
    photoAlt: 'Deportistas descansando en un parque con su pulsera turquesa TQUiDO puesta en la muñeca',
  },
  {
    kind: 'motociclistas',
    title: 'Motociclistas en ciudad o carretera',
    description:
      'Si ruedas todos los días o viajas en moto y tu celular queda bloqueado, quien te ayude en la vía escanea tu pulsera para ver tu tipo de sangre, EPS, alergias y avisar a tu familia.',
    photo: motoPhoto,
    photoAlt: 'Motociclista colombiano junto a su motocicleta en carretera de montaña usando su pulsera TQUiDO',
  },
  {
    kind: 'mascotas',
    title: 'Perros, gatos y mascotas',
    description:
      'En el collar o arnés de tu compañero peludo. Si se asusta o se aleja en el parque, quien lo encuentre escanea su plaquita QR, ve cómo calmarlo y llama a su familia humana.',
    photo: mascotasPhoto,
    photoAlt: 'Perro criollo dorado junto a su dueña en un parque soleado usando su collar turquesa con plaquita QR TQUiDO',
  },
];

const BraceletPreviewSvg: React.FC<{ bandHex: string; title: string }> = ({ bandHex, title }) => {
  const isTinta = bandHex.toUpperCase() === '#1F2937';
  const strokeShade = isTinta ? 'rgba(255,247,238,0.22)' : 'rgba(11,110,107,0.18)';
  const ridgeColor = isTinta ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.28)';

  return (
    <svg
      viewBox="0 0 260 110"
      className="w-full h-24 max-w-[230px]"
      role="img"
      aria-label={`Vista previa de pulsera ${title}`}
    >
      {/* Correa izquierda y derecha con ranuras sutiles */}
      <rect
        x="10"
        y="37"
        width="240"
        height="36"
        rx="18"
        fill={bandHex}
        stroke={strokeShade}
        strokeWidth="2"
      />
      <rect x="26" y="45" width="4" height="20" rx="2" fill={ridgeColor} />
      <rect x="38" y="45" width="4" height="20" rx="2" fill={ridgeColor} />
      <rect x="50" y="45" width="4" height="20" rx="2" fill={ridgeColor} />
      <rect x="206" y="45" width="4" height="20" rx="2" fill={ridgeColor} />
      <rect x="218" y="45" width="4" height="20" rx="2" fill={ridgeColor} />
      <rect x="230" y="45" width="4" height="20" rx="2" fill={ridgeColor} />

      {/* Módulo central con placa QR y detalle coral TQUiDO */}
      <rect
        x="92"
        y="21"
        width="76"
        height="68"
        rx="18"
        fill={bandHex}
        stroke={strokeShade}
        strokeWidth="2"
      />
      <rect
        x="102"
        y="29"
        width="56"
        height="52"
        rx="12"
        fill="#FFFFFF"
        stroke="#DDF3F1"
        strokeWidth="2"
      />
      {/* Cuadritos QR estilizados */}
      <rect x="111" y="38" width="13" height="13" rx="3" fill="#1F2937" />
      <rect x="114.5" y="41.5" width="6" height="6" rx="1.5" fill="#FFFFFF" />
      <rect x="136" y="38" width="13" height="13" rx="3" fill="#1F2937" />
      <rect x="139.5" y="41.5" width="6" height="6" rx="1.5" fill="#FFFFFF" />
      <rect x="111" y="59" width="13" height="13" rx="3" fill="#1F2937" />
      <rect x="114.5" y="62.5" width="6" height="6" rx="1.5" fill="#FFFFFF" />
      <rect x="128" y="53" width="6" height="6" rx="1.5" fill="#0E9F9A" />
      <rect x="138" y="61" width="11" height="11" rx="3" fill="#FF7A59" />
    </svg>
  );
};

const HOW_IT_WORKS_STEPS = [
  {
    key: 'paso1',
    num: '01',
    title: 'Activa tu pulsera o plaquita',
    description:
      'Cuando recibes tu pulsera o plaquita física, escaneas el QR, creas tu cuenta familiar y la activas en 2 minutos.',
    photo: paso1Photo,
    photoAlt:
      'Manos sosteniendo una pulsera turquesa TQUiDO junto a un celular escaneando el código QR sobre una mesa de madera',
    icon: QrCode,
  },
  {
    key: 'paso2',
    num: '02',
    title: 'Completa la ficha y elige qué se muestra',
    description:
      'Cada dato tiene un interruptor Público / Privado. Tú decides qué información de cuidado y qué teléfonos se ven.',
    photo: paso2Photo,
    photoAlt:
      'Familiar configurando en su celular los controles de privacidad de su ficha TQUiDO junto a su pulsera turquesa y placa de mascota',
    icon: Lock,
  },
  {
    key: 'paso3',
    num: '03',
    title: 'Si se pierde, la escanean y te avisan',
    description:
      'Quien la encuentre escanea el QR, te llama o escribe por WhatsApp con un toque, y recibes aviso inmediato con la ubicación.',
    photo: paso3Photo,
    photoAlt:
      'Persona amable en un parque soleado escaneando la pulsera QR TQUiDO de un adulto mayor para contactar a su familia',
    icon: PhoneCall,
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenBuyModal,
  onNavigatePrivacy,
}) => {
  const { isDark, toggleTheme } = useTheme();
  const qrPatternParallaxRef = useScrollParallax(0.14, 26);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});

  const markPhotoFailed = (key: string) => {
    setFailedPhotos((prev) => ({ ...prev, [key]: true }));
  };

  return (
    <main className="bg-[#FFF7EE] dark:bg-[#073C3A] transition-colors">
      {/* Hero con fotografía real y patrón sutil de cuadritos QR en brisa/turquesa/coral */}
      <section className="relative overflow-hidden bg-[#FFF7EE] dark:bg-[#073C3A]">
        <div
          ref={qrPatternParallaxRef}
          aria-hidden="true"
          className="grid grid-cols-4 gap-2.5 absolute top-5 right-4 sm:right-10 opacity-70 pointer-events-none"
        >
          <span className="w-5 h-5 rounded-[6px] bg-[#0E9F9A]/10 dark:bg-[#7CE3DD]/12" />
          <span className="w-5 h-5 rounded-[6px] bg-[#DDF3F1] dark:bg-[#116A67]/45" />
          <span className="w-5 h-5 rounded-[6px] bg-[#FF7A59]/20" />
          <span className="w-5 h-5 rounded-[6px] bg-[#0E9F9A]/10 dark:bg-[#7CE3DD]/12" />
          <span className="w-5 h-5 rounded-[6px] bg-transparent" />
          <span className="w-5 h-5 rounded-[6px] bg-[#0E9F9A]/10 dark:bg-[#7CE3DD]/12" />
          <span className="w-5 h-5 rounded-[6px] bg-transparent" />
          <span className="w-5 h-5 rounded-[6px] bg-[#DDF3F1] dark:bg-[#116A67]/45" />
          <span className="w-5 h-5 rounded-[6px] bg-[#0E9F9A]/10 dark:bg-[#7CE3DD]/12" />
          <span className="w-5 h-5 rounded-[6px] bg-transparent" />
          <span className="w-5 h-5 rounded-[6px] bg-[#DDF3F1] dark:bg-[#116A67]/45" />
          <span className="w-5 h-5 rounded-[6px] bg-[#FF7A59]/18" />
        </div>

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-12 sm:pt-12 sm:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <ScrollReveal immediate variant="up" duration={560} className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">
                  Pulseras y plaquitas QR de cuidado familiar · Personas y mascotas
                </p>

                <button
                  type="button"
                  onClick={toggleTheme}
                  className="min-h-[48px] px-4 rounded-full bg-white dark:bg-[#0B524F] border border-[#0B6E6B]/20 dark:border-[#DDF3F1]/25 text-xs sm:text-sm font-bold text-[#0B6E6B] dark:text-[#FFF7EE] inline-flex items-center gap-1.5 hover:bg-[#DDF3F1] dark:hover:bg-[#116A67] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isDark ? (
                    <>
                      <Sun className="w-4 h-4 text-[#FFC857]" aria-hidden="true" />
                      <span>Modo claro</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-4 h-4" aria-hidden="true" />
                      <span>Modo turquesa</span>
                    </>
                  )}
                </button>
              </div>

              <h1 className="text-[32px] sm:text-[48px] font-extrabold text-[#1F2937] dark:text-[#FFF7EE] leading-[1.2] text-balance">
                Si se pierde, que lo encuentren. Si lo encuentran, que te llamen.
              </h1>

              <p className="text-base sm:text-lg text-[#6B7280] dark:text-[#CBEAE7] max-w-xl leading-[1.6]">
                Una pulsera o plaquita con QR y una ficha que tú controlas, para que tu familia sea avisada con un escaneo.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <Button variant="primary" size="lg" onClick={() => onOpenBuyModal('Turquesa')}>
                  Quiero mi pulsera o plaquita
                  <ArrowRight className="w-5 h-5" aria-hidden="true" />
                </Button>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={() => {
                    const el = document.getElementById('como-funciona');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  Cómo funciona
                </Button>
              </div>

              <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#6B7280] dark:text-[#CBEAE7] font-semibold">
                <span>Sin apps para quien ayuda</span>
                <span aria-hidden="true">·</span>
                <span>Tú decides qué se muestra</span>
                <span aria-hidden="true">·</span>
                <span>Aviso automático al instante</span>
              </div>
            </ScrollReveal>

            {/* Fotografía principal en el Hero */}
            <ScrollReveal immediate variant="scale" delay={110} duration={640} className="lg:col-span-6 flex">
              <div className="relative w-full rounded-[24px] overflow-hidden bg-white dark:bg-[#0B524F] shadow-[var(--tq-sombra)] border border-transparent dark:border-[#DDF3F1]/20 flex flex-col">
                <div className="relative flex-1 min-h-[280px] sm:min-h-[360px] lg:min-h-[420px] bg-gradient-to-br from-[#0B6E6B] to-[#0E9F9A]">
                  {!failedPhotos.hero ? (
                    <img
                      src={heroFamilyPhoto}
                      alt="Abuelo y nieta usando pulseras turquesa TQUiDO mientras un familiar escanea el código QR con su celular"
                      referrerPolicy="no-referrer"
                      loading="eager"
                      onError={() => markPhotoFailed('hero')}
                      className="absolute inset-0 w-full h-full object-cover object-center"
                    />
                  ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center text-white gap-3">
                      <QrCode className="w-14 h-14 text-[#DDF3F1]" aria-hidden="true" />
                      <p className="text-lg font-extrabold">Te cuido, aunque no esté contigo</p>
                    </div>
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#062F2D]/90 via-[#062F2D]/45 to-transparent pointer-events-none"
                  />
                  <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-white">
                    <p className="text-sm sm:text-base font-bold">
                      Escanea con la cámara · Llama al instante · Sin app extra
                    </p>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Cómo funciona: 3 tarjetas con fotografía real */}
      <section id="como-funciona" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <ScrollReveal variant="up" className="max-w-2xl mb-10">
          <h2 className="text-[24px] sm:text-[32px] font-extrabold text-[#1F2937] dark:text-[#FFF7EE] text-balance">
            Cuidar a los tuyos en tres pasos
          </h2>
          <p className="text-base text-[#6B7280] dark:text-[#CBEAE7] mt-2">
            Pensado para que cualquier familiar lo configure en minutos y con cariño.
          </p>
        </ScrollReveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {HOW_IT_WORKS_STEPS.map((step, idx) => {
            const StepIcon = step.icon;
            const hasError = Boolean(failedPhotos[step.key]);

            return (
              <ScrollReveal key={step.key} variant="up" delay={idx * 90} className="h-full">
                <article className="group h-full bg-white dark:bg-[#0B524F] rounded-[24px] overflow-hidden shadow-[var(--tq-sombra)] border border-transparent dark:border-[#DDF3F1]/15 flex flex-col transition-transform duration-200 hover:-translate-y-0.5">
                  <div className="relative aspect-[4/3] bg-gradient-to-br from-[#DDF3F1] to-[#BCE7E3] dark:from-[#094644] dark:to-[#116A67] overflow-hidden">
                    {!hasError ? (
                      <img
                        src={step.photo}
                        alt={step.photoAlt}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={() => markPhotoFailed(step.key)}
                        className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-2 text-[#0B6E6B] dark:text-[#DDF3F1]">
                        <StepIcon className="w-10 h-10" aria-hidden="true" />
                        <span className="text-sm font-extrabold tabular-nums">Paso {step.num}</span>
                      </div>
                    )}
                  </div>

                  <div className="p-6 sm:p-7 space-y-3 flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-2 text-sm font-extrabold text-[#0B6E6B] dark:text-[#7CE3DD] tabular-nums">
                      <span>Paso {step.num}</span>
                      <StepIcon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-[20px] sm:text-[22px] font-bold text-[#1F2937] dark:text-[#FFF7EE] leading-snug">
                      {step.title}
                    </h3>
                    <p className="text-base text-[#6B7280] dark:text-[#CBEAE7] leading-[1.6]">
                      {step.description}
                    </p>
                  </div>
                </article>
              </ScrollReveal>
            );
          })}
        </div>
      </section>

      {/* Para quién: tarjetas con fotografías reales en luz natural */}
      <section id="para-quien" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <ScrollReveal variant="up" className="max-w-2xl mb-10">
          <h2 className="text-[24px] sm:text-[32px] font-extrabold text-[#1F2937] dark:text-[#FFF7EE] text-balance">
            Cuidamos a quien más quieres
          </h2>
          <p className="text-base text-[#6B7280] dark:text-[#CBEAE7] mt-2">
            Desde una sola cuenta familiar proteges a niños, adultos mayores, personas que requieren apoyo, deportistas, motociclistas y mascotas.
          </p>
        </ScrollReveal>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {AUDIENCE_ITEMS.map((item, idx) => {
            const hasError = Boolean(failedPhotos[item.kind]);

            return (
              <ScrollReveal
                key={item.kind}
                variant="up"
                delay={(idx % 2) * 90}
                className="h-full"
              >
                <article className="group h-full bg-white dark:bg-[#0B524F] rounded-[24px] overflow-hidden shadow-[var(--tq-sombra)] border border-transparent dark:border-[#DDF3F1]/15 flex flex-col transition-transform duration-200 hover:-translate-y-0.5">
                  <div className="relative aspect-[4/3] bg-[#0B6E6B] overflow-hidden">
                    {!hasError ? (
                      <img
                        src={item.photo}
                        alt={item.photoAlt}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        onError={() => markPhotoFailed(item.kind)}
                        className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-6">
                        <AudienceIllustration kind={item.kind} />
                      </div>
                    )}
                  </div>
                  <div className="p-6 space-y-2 flex-1">
                    <h3 className="text-[20px] sm:text-[24px] font-bold text-[#1F2937] dark:text-[#FFF7EE]">
                      {item.title}
                    </h3>
                    <p className="text-base text-[#6B7280] dark:text-[#CBEAE7] leading-[1.6]">
                      {item.description}
                    </p>
                  </div>
                </article>
              </ScrollReveal>
            );
          })}
        </div>
      </section>

      {/* Privacidad: Turquesa profundo de marca */}
      <section id="privacidad" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <ScrollReveal variant="scale">
          <div className="bg-[#0B6E6B] dark:bg-[#0B524F] text-white rounded-[24px] p-7 sm:p-10 shadow-[0_8px_24px_rgba(11,110,107,0.20)] border border-transparent dark:border-[#7CE3DD]/20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 space-y-4">
                <h2 className="text-[24px] sm:text-[32px] font-extrabold text-white text-balance">
                  Tú decides qué se muestra.
                </h2>
                <p className="text-base sm:text-lg text-white/90 leading-[1.6]">
                  Tu tranquilidad y la privacidad de tu familia son lo primero. En TQUiDO ningún dato privado sale de tu cuenta sin tu autorización.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={onNavigatePrivacy}
                    className="min-h-[48px] inline-flex items-center gap-2 text-base font-bold text-[#FFC857] hover:underline underline-offset-4 cursor-pointer"
                  >
                    Leer política de privacidad (Ley 1581)
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-3.5">
                <ScrollReveal variant="right" delay={70} distance={20}>
                  <div className="flex items-start gap-3.5 p-4 rounded-[16px] bg-white/10">
                    <EyeOff className="w-6 h-6 text-[#FFC857] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-bold text-white">Campos públicos o privados</p>
                      <p className="text-sm text-white/85 mt-0.5 leading-relaxed">
                        Dirección, documento de identidad e información extra son privados por defecto y nunca llegan al navegador público.
                      </p>
                    </div>
                  </div>
                </ScrollReveal>

                <ScrollReveal variant="right" delay={145} distance={20}>
                  <div className="flex items-start gap-3.5 p-4 rounded-[16px] bg-white/10">
                    <HeartHandshake className="w-6 h-6 text-[#FF7A59] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-bold text-white">Desactivar el QR en cualquier momento</p>
                      <p className="text-sm text-white/85 mt-0.5 leading-relaxed">
                        Si la pulsera se extravía, la desactivas en un toque y el código deja de mostrar datos.
                      </p>
                    </div>
                  </div>
                </ScrollReveal>

                <ScrollReveal variant="right" delay={220} distance={20}>
                  <div className="flex items-start gap-3.5 p-4 rounded-[16px] bg-white/10">
                    <ShieldCheck className="w-6 h-6 text-[#DDF3F1] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-bold text-white">Sin rastreo de ubicación</p>
                      <p className="text-sm text-white/85 mt-0.5 leading-relaxed">
                        No vigilamos ni rastreamos personas. La ubicación aproximada solo se envía si quien escanea acepta compartirla.
                      </p>
                    </div>
                  </div>
                </ScrollReveal>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* Colores de pulsera */}
      <section id="colores-pulsera" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <ScrollReveal variant="up" className="max-w-2xl mb-10">
          <h2 className="text-[24px] sm:text-[32px] font-extrabold text-[#1F2937] dark:text-[#FFF7EE] text-balance">
            Elige el color de tu pulsera TQUiDO
          </h2>
          <p className="text-base text-[#6B7280] dark:text-[#CBEAE7] mt-2">
            Cómodas, resistentes al agua y listas para activar en minutos. Precio de referencia editable por lote.
          </p>
        </ScrollReveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {BRACELET_COLORS.map((item, idx) => (
            <ScrollReveal key={item.name} variant="up" delay={idx * 75} className="h-full">
              <article className="group h-full bg-white dark:bg-[#0B524F] rounded-[24px] p-6 shadow-[var(--tq-sombra)] border border-transparent dark:border-[#DDF3F1]/15 flex flex-col justify-between gap-5 transition-transform duration-200 hover:-translate-y-0.5">
                <div className="space-y-4">
                  <div className="h-32 rounded-[16px] bg-[#FFF7EE] dark:bg-[#094644] flex items-center justify-center p-4 transition-transform duration-300 group-hover:scale-[1.03]">
                    <BraceletPreviewSvg bandHex={item.bandHex} title={item.title} />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[20px] font-bold text-[#1F2937] dark:text-[#FFF7EE]">
                        {item.title}
                      </h3>
                      <span
                        className="w-5 h-5 rounded-full shrink-0 border border-[#1F2937]/15 dark:border-[#FFF7EE]/30"
                        style={{ backgroundColor: item.bandHex }}
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7]">{item.note}</p>
                    <p className="text-xl font-extrabold text-[#0B6E6B] dark:text-[#FFC857] tabular-nums pt-1">
                      {item.price}
                    </p>
                  </div>
                </div>

                <Button
                  variant="secondary"
                  fullWidth
                  onClick={() => onOpenBuyModal(item.name)}
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  Elegir
                </Button>
              </article>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* Preguntas frecuentes */}
      <section id="preguntas" className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <ScrollReveal variant="up" className="text-center mb-10">
          <h2 className="text-[24px] sm:text-[32px] font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
            Preguntas frecuentes
          </h2>
          <p className="text-base text-[#6B7280] dark:text-[#CBEAE7] mt-2">
            Respuestas claras sobre cómo funciona tu pulsera TQUiDO.
          </p>
        </ScrollReveal>

        <div className="space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqIndex === idx;
            const panelId = `faq-panel-${idx}`;
            return (
              <ScrollReveal key={item.q} variant="up" delay={idx * 45} distance={16}>
                <div className="bg-white dark:bg-[#0B524F] rounded-[24px] shadow-[var(--tq-sombra)] border border-transparent dark:border-[#DDF3F1]/15 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    className="w-full min-h-[56px] px-6 py-4 text-left flex items-center justify-between gap-4 cursor-pointer hover:bg-[#DDF3F1]/40 dark:hover:bg-[#116A67]/60 transition-colors"
                  >
                    <span className="text-base sm:text-lg font-bold text-[#1F2937] dark:text-[#FFF7EE]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#0B6E6B] dark:text-[#7CE3DD] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div
                      id={panelId}
                      className="px-6 pb-5 text-base text-[#6B7280] dark:text-[#CBEAE7] leading-[1.6] tq-faq-enter"
                    >
                      {item.a}
                    </div>
                  )}
                </div>
              </ScrollReveal>
            );
          })}
        </div>
      </section>

      {/* Llamado final: Turquesa de marca con logo negativo */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 pb-8">
        <ScrollReveal variant="scale">
          <div className="bg-[#0E9F9A] dark:bg-[#0B6E6B] text-white rounded-[24px] p-8 sm:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-[0_8px_24px_rgba(11,110,107,0.18)] border border-transparent dark:border-[#7CE3DD]/25">
            <div className="space-y-4 max-w-xl">
              <TquidoLogo color="#FFFFFF" ring="#FFFFFF" accent="#FF7A59" width={170} />
              <h2 className="text-[24px] sm:text-[32px] font-extrabold text-white text-balance">
                Hoy empieza a cuidarte de otra forma.
              </h2>
              <p className="text-base sm:text-lg text-white/95">
                Te cuido, aunque no esté contigo. Pide tu pulsera o plaquita QR y protégelos hoy mismo.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
              <Button variant="coral" size="lg" onClick={() => onOpenBuyModal('Turquesa')}>
                Quiero mi pulsera o plaquita
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </ScrollReveal>
      </section>
    </main>
  );
};

