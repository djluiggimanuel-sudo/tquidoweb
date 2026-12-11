import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  HeartPulse,
  HelpCircle,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  ShieldAlert,
  WifiOff,
} from 'lucide-react';
import { PersonAvatar } from '../components/illustrations/FamilyIllustrations';
import { Button } from '../components/ui/Button';
import { ScrollReveal } from '../components/ui/ScrollReveal';
import { StatusChip } from '../components/ui/StatusChip';
import { TquidoLoader } from '../components/ui/TquidoLoader';
import { TquidoSymbol } from '../components/ui/TquidoLogo';
import { useTheme } from '../hooks/useTheme';
import { ApiError } from '../services/apiClient';
import {
  getPublicBraceletByCode,
  registerPublicScan,
  updatePublicScanLocation,
} from '../services/braceletService';
import { ApproximateLocation, PublicBraceletLookupResult } from '../types/domain';

interface PublicBraceletPageProps {
  codigoPublico: string;
  onBackHome: () => void;
  onStartActivation: (codigoPublico: string) => void;
}

export const PublicBraceletPage: React.FC<PublicBraceletPageProps> = ({
  codigoPublico,
  onBackHome,
  onStartActivation,
}) => {
  const { isDark } = useTheme();
  const [result, setResult] = useState<PublicBraceletLookupResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [networkOfflineError, setNetworkOfflineError] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const lastRegisteredCodeRef = useRef<string | null>(null);
  const activeScanIdRef = useRef<string | null>(null);

  const [locationState, setLocationState] = useState<
    'idle' | 'requesting' | 'shared' | 'denied_recorded'
  >('idle');
  const [sharedCoords, setSharedCoords] = useState<ApproximateLocation | null>(null);

  // Etiqueta noindex obligatoria para que Google no indexe fichas públicas
  useEffect(() => {
    let metaRobots = document.querySelector('meta[name="robots"]');
    const created = !metaRobots;
    if (!metaRobots) {
      metaRobots = document.createElement('meta');
      metaRobots.setAttribute('name', 'robots');
      document.head.appendChild(metaRobots);
    }
    const previousContent = metaRobots.getAttribute('content');
    metaRobots.setAttribute('content', 'noindex, nofollow');

    return () => {
      if (created) {
        metaRobots?.remove();
      } else if (previousContent !== null) {
        metaRobots?.setAttribute('content', previousContent);
      } else {
        metaRobots?.removeAttribute('content');
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let fallbackTimer: number | null = null;
    setLoading(true);
    setNetworkOfflineError(false);
    setLocationState('idle');
    setSharedCoords(null);
    activeScanIdRef.current = null;

    getPublicBraceletByCode(codigoPublico)
      .then((res) => {
        if (cancelled) return;
        setResult(res);
        setLoading(false);

        if (res.status !== 'activa') {
          lastRegisteredCodeRef.current = null;
          return;
        }
        if (lastRegisteredCodeRef.current === res.codigoPublico) {
          return;
        }
        lastRegisteredCodeRef.current = res.codigoPublico;

        const notifyCtx = {
          personName: res.profile.nombreCompleto,
          modoPerdido: res.profile.modoPerdido,
        };

        let initialSent = false;
        let scanPromise: Promise<string | null> | null = null;

        const ensureInitialScan = (coords?: ApproximateLocation): Promise<string | null> => {
          if (scanPromise) return scanPromise;
          initialSent = true;
          scanPromise = registerPublicScan(res.codigoPublico, coords, notifyCtx).then((log) => {
            if (cancelled) return null;
            if (log) {
              activeScanIdRef.current = log.id;
              if (log.ubicacionAproximada) {
                setSharedCoords(log.ubicacionAproximada);
                setLocationState(
                  log.ubicacionAproximada.fuente === 'gps' ? 'shared' : 'denied_recorded'
                );
              }
              return log.id;
            }
            return null;
          });
          return scanPromise;
        };

        // Captura automática de ubicación y dirección apenas se escanea el QR
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
          setLocationState('requesting');
          ensureInitialScan().then(() => {
            if (!cancelled) {
              setLocationState((prev) => (prev === 'shared' ? 'shared' : 'denied_recorded'));
            }
          });
          return;
        }

        setLocationState('requesting');

        // Si el GPS tarda más de 1.4s, registramos el escaneo de inmediato y luego lo enriquecemos con GPS
        fallbackTimer = window.setTimeout(() => {
          if (!cancelled && !initialSent) {
            ensureInitialScan();
          }
        }, 1400);

        navigator.geolocation.getCurrentPosition(
          async (position) => {
            if (cancelled) return;
            if (fallbackTimer) {
              window.clearTimeout(fallbackTimer);
              fallbackTimer = null;
            }
            const approx: ApproximateLocation = {
              lat: Number(position.coords.latitude.toFixed(5)),
              lng: Number(position.coords.longitude.toFixed(5)),
              precisionMetros: Math.round(position.coords.accuracy),
            };

            if (!initialSent) {
              await ensureInitialScan(approx);
              if (!cancelled) {
                setSharedCoords((prev) => prev || approx);
                setLocationState('shared');
              }
            } else {
              const existingId = (await scanPromise) || activeScanIdRef.current;
              if (existingId && !cancelled) {
                const updated = await updatePublicScanLocation(
                  res.codigoPublico,
                  existingId,
                  approx,
                  notifyCtx
                );
                if (!cancelled) {
                  setSharedCoords(updated?.ubicacionAproximada || approx);
                  setLocationState('shared');
                }
              }
            }
          },
          async () => {
            if (cancelled) return;
            if (fallbackTimer) {
              window.clearTimeout(fallbackTimer);
              fallbackTimer = null;
            }
            await ensureInitialScan();
            if (!cancelled) {
              setLocationState('denied_recorded');
            }
          },
          { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
        );
      })
      .catch((err) => {
        if (cancelled) return;
        const isConnectivityFailure =
          !(err instanceof ApiError) ||
          (typeof navigator !== 'undefined' && !navigator.onLine);
        if (isConnectivityFailure) {
          setResult(null);
          setNetworkOfflineError(true);
        } else {
          setResult({ status: 'no_encontrada', codigoPublico });
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
      if (fallbackTimer) {
        window.clearTimeout(fallbackTimer);
      }
    };
  }, [codigoPublico, retryTick]);

  const handleShareLocation = () => {
    if (!result || result.status !== 'activa') return;

    const notifyCtx = {
      personName: result.profile.nombreCompleto,
      modoPerdido: result.profile.modoPerdido,
    };

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationState('denied_recorded');
      return;
    }

    setLocationState('requesting');
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const approx: ApproximateLocation = {
          lat: Number(position.coords.latitude.toFixed(5)),
          lng: Number(position.coords.longitude.toFixed(5)),
          precisionMetros: Math.round(position.coords.accuracy),
        };
        const existingScanId = activeScanIdRef.current;
        const scan = existingScanId
          ? await updatePublicScanLocation(result.codigoPublico, existingScanId, approx, notifyCtx)
          : await registerPublicScan(result.codigoPublico, approx, notifyCtx);
        if (scan) {
          activeScanIdRef.current = scan.id;
        }
        setSharedCoords(scan?.ubicacionAproximada || approx);
        setLocationState('shared');
      },
      () => {
        setLocationState('denied_recorded');
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
    );
  };

  return (
    <div className="min-h-screen bg-[#FFF7EE] dark:bg-[#073C3A] flex flex-col transition-colors">
      {/* Banner superior Modo Perdido (#B42331, 18 px/800, visible arriba sin perder legibilidad) */}
      {!loading && !networkOfflineError && result?.status === 'activa' && result.profile.modoPerdido && (
        <section
          role="alert"
          className="bg-[#B42331] text-white border-b border-white/15 shadow-[0_6px_20px_rgba(180,35,49,0.28)]"
        >
          <div className="max-w-5xl mx-auto px-4 py-4 sm:py-5 flex items-start gap-3">
            <span className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center shrink-0 motion-safe:animate-pulse">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="space-y-0.5">
              <p className="text-[18px] font-extrabold leading-snug">
                Si me pierdo, avisa a mi familia.
              </p>
              {result.profile.mensajePerdido && (
                <p className="text-base text-white/95 leading-relaxed font-semibold">
                  {result.profile.mensajePerdido}
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Barra mínima sin menús ni distracciones */}
      <div className="max-w-5xl w-full mx-auto px-4 pt-3 sm:pt-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackHome}
          className="min-h-[48px] px-3.5 inline-flex items-center gap-2 rounded-full text-sm sm:text-base font-bold text-[#0B6E6B] dark:text-[#DDF3F1] hover:bg-white dark:hover:bg-[#0B524F] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Volver a TQUiDO</span>
        </button>

        <TquidoSymbol
          size={36}
          ring={isDark ? '#FFFFFF' : '#0E9F9A'}
          aria-hidden="true"
        />
      </div>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-4 sm:py-6 space-y-6">
        {loading && <TquidoLoader message="Un momento, te cuidamos los datos..." />}

        {!loading && networkOfflineError && (
          <section className="max-w-xl mx-auto bg-white dark:bg-[#0B524F] rounded-[24px] p-7 sm:p-10 shadow-[var(--tq-sombra)] border border-transparent dark:border-[#DDF3F1]/15 text-center space-y-5">
            <div className="w-16 h-16 rounded-full bg-[#DDF3F1] dark:bg-[#116A67] text-[#0B6E6B] dark:text-[#DDF3F1] flex items-center justify-center mx-auto">
              <WifiOff className="w-8 h-8" aria-hidden="true" />
            </div>
            <div className="space-y-2 max-w-md mx-auto">
              <h1 className="text-2xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                Sin internet por ahora
              </h1>
              <p className="text-base text-[#6B7280] dark:text-[#CBEAE7] leading-[1.6]">
                Cuando vuelva la conexión, seguimos cuidando. Revisa tus datos móviles o Wi-Fi y vuelve a intentar.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button variant="primary" size="lg" onClick={() => setRetryTick((t) => t + 1)}>
                <RefreshCw className="w-5 h-5" aria-hidden="true" />
                Volver a intentar
              </Button>
              <Button variant="secondary" size="lg" onClick={onBackHome}>
                Ir al inicio
              </Button>
            </div>
          </section>
        )}

        {/* Pulsera sin activar: pantalla de bienvenida con patrón sutil QR y símbolo */}
        {!loading && !networkOfflineError && result && result.status === 'sin_activar' && (
          <section className="relative overflow-hidden max-w-xl mx-auto bg-white dark:bg-[#0B524F] rounded-[24px] p-7 sm:p-10 shadow-[var(--tq-sombra)] border border-transparent dark:border-[#DDF3F1]/15 text-center space-y-6">
            <div
              aria-hidden="true"
              className="grid grid-cols-3 gap-2 absolute top-4 right-4 opacity-75 pointer-events-none"
            >
              <span className="w-4 h-4 rounded-[6px] bg-[#DDF3F1] dark:bg-[#116A67]" />
              <span className="w-4 h-4 rounded-[6px] bg-[#0E9F9A]/15 dark:bg-[#7CE3DD]/18" />
              <span className="w-4 h-4 rounded-[6px] bg-[#FF7A59]/25" />
              <span className="w-4 h-4 rounded-[6px] bg-transparent" />
              <span className="w-4 h-4 rounded-[6px] bg-[#0E9F9A]/15 dark:bg-[#7CE3DD]/18" />
              <span className="w-4 h-4 rounded-[6px] bg-[#DDF3F1] dark:bg-[#116A67]" />
            </div>

            <div className="relative flex justify-center pt-1">
              <TquidoSymbol size={76} ring={isDark ? '#FFFFFF' : '#0E9F9A'} />
            </div>

            <div className="relative space-y-2.5 max-w-md mx-auto">
              <h1 className="text-[24px] sm:text-[32px] font-extrabold text-[#1F2937] dark:text-[#FFF7EE] leading-[1.2] text-balance">
                Este código QR aún no está activado
              </h1>
              <p className="text-base text-[#6B7280] dark:text-[#CBEAE7] leading-[1.6]">
                Los códigos TQUiDO son asignados por nuestro equipo administrador al entregar tu pulsera o plaquita. Si ya fue asignado a tu cuenta, ingresa a tu panel familiar para completar la ficha.
              </p>
            </div>

            <div className="relative pt-1 flex flex-col sm:flex-row gap-3 justify-center">
              <Button variant="primary" size="lg" onClick={() => onStartActivation(result.codigoPublico)}>
                Ir a mi panel familiar
              </Button>
              <Button variant="secondary" size="lg" onClick={onBackHome}>
                Conocer TQUiDO
              </Button>
            </div>

            <p className="relative text-sm text-[#6B7280] dark:text-[#CBEAE7] font-mono tabular-nums">
              Código: {result.codigoPublico}
            </p>
          </section>
        )}

        {/* Pulsera desactivada o no encontrada: mensaje neutro sin datos */}
        {!loading &&
          !networkOfflineError &&
          result &&
          (result.status === 'desactivada' || result.status === 'no_encontrada') && (
          <section className="max-w-xl mx-auto bg-white dark:bg-[#0B524F] rounded-[24px] p-7 sm:p-10 shadow-[var(--tq-sombra)] border border-transparent dark:border-[#DDF3F1]/15 text-center space-y-5">
            <div className="w-16 h-16 rounded-full bg-[#E5E7EB] dark:bg-[#116A67] text-[#374151] dark:text-[#DDF3F1] flex items-center justify-center mx-auto">
              <ShieldAlert className="w-8 h-8" aria-hidden="true" />
            </div>
            <div className="space-y-2 max-w-md mx-auto">
              <h1 className="text-[24px] sm:text-[28px] font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                Esta pulsera no está disponible
              </h1>
              <p className="text-base text-[#6B7280] dark:text-[#CBEAE7] leading-[1.6]">
                Es posible que su familia la haya desactivado o que el código no sea válido. Por privacidad no mostramos datos.
              </p>
            </div>
            <div className="pt-1">
              <Button variant="secondary" size="lg" onClick={onBackHome}>
                Ir a TQUiDO
              </Button>
            </div>
          </section>
        )}

        {/* Pulsera o plaquita activa */}
        {!loading && !networkOfflineError && result && result.status === 'activa' && (() => {
          const p = result.profile;
          const isPet = p.tipoPerfil === 'mascota';
          const primaryContact = p.contactos[0];
          const displayName = p.apodo || p.nombreCompleto || (isPet ? 'Tu mascota TQUiDO' : 'Tu amigo de TQUiDO');
          const hasHealthInfo = Boolean(
            p.tipoSangre ||
              p.alergias ||
              p.medicamentos ||
              (p.condiciones && p.condiciones.length > 0) ||
              p.condicionTextoLibre ||
              p.epsSeguro ||
              p.instruccionesAyuda ||
              p.notasImportantes
          );

          const buildWhatsAppLink = (whatsappNumber: string, includeCoords?: ApproximateLocation | null) => {
            const itemNoun = isPet ? 'plaquita' : 'pulsera';
            const baseText = p.modoPerdido
              ? `Hola, acabo de escanear la ${itemNoun} TQUiDO de ${p.nombreCompleto || displayName} (está en modo perdido) y quiero ayudar a que vuelva a casa.`
              : `Hola, acabo de escanear la ${itemNoun} TQUiDO de ${p.nombreCompleto || displayName}.`;
            const mapPart = includeCoords
              ? `${includeCoords.direccion ? ` Dirección detectada: ${includeCoords.direccion}.` : ''} Mapa: https://maps.google.com/?q=${includeCoords.lat},${includeCoords.lng}`
              : '';
            return `https://wa.me/${whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(baseText + mapPart)}`;
          };

          const locationSection = (
            <section className="bg-white dark:bg-[#0B524F] rounded-[24px] p-5 sm:p-6 shadow-[var(--tq-sombra)] border border-transparent dark:border-[#DDF3F1]/15 space-y-3.5">
              <div className="flex items-start gap-3">
                <MapPin className="w-6 h-6 text-[#0B6E6B] dark:text-[#7CE3DD] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <h2 className="text-lg font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                    Aviso automático de dirección
                  </h2>
                  <p className="text-sm sm:text-base text-[#6B7280] dark:text-[#CBEAE7] leading-relaxed">
                    Al escanear este QR enviamos automáticamente la dirección únicamente al usuario que administra este código.
                  </p>
                </div>
              </div>

              {locationState === 'idle' && (
                <Button
                  variant="secondary"
                  size="lg"
                  fullWidth
                  onClick={handleShareLocation}
                >
                  <MapPin className="w-5 h-5" aria-hidden="true" />
                  Enviar dirección exacta a la familia
                </Button>
              )}

              {locationState === 'requesting' && (
                <div className="rounded-[16px] bg-[#DDF3F1] dark:bg-[#116A67] p-4 text-sm sm:text-base font-bold text-[#0B6E6B] dark:text-[#FFF7EE]">
                  Detectando y enviando la dirección del escaneo a la familia...
                </div>
              )}

              {locationState === 'shared' && sharedCoords && (
                <div className="rounded-[16px] bg-[#DCF5E8] p-4 space-y-3">
                  <div className="flex items-start gap-2.5 text-[#14633F]">
                    <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="text-sm sm:text-base space-y-0.5">
                      <p className="font-bold">
                        Listo, enviamos automáticamente esta dirección a la familia:
                      </p>
                      {sharedCoords.direccion && (
                        <p className="font-extrabold text-[#0B524F]">
                          {sharedCoords.direccion}
                        </p>
                      )}
                      <p className="tabular-nums text-xs opacity-85">
                        Coordenadas: {sharedCoords.lat}, {sharedCoords.lng}
                      </p>
                    </div>
                  </div>
                  {primaryContact && (
                    <a
                      href={buildWhatsAppLink(primaryContact.whatsapp, sharedCoords)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[48px] px-5 py-2.5 rounded-full bg-[#0B6E6B] hover:bg-[#095C5A] text-white font-bold text-sm inline-flex items-center justify-center gap-2 w-full"
                    >
                      <MessageCircle className="w-4 h-4" aria-hidden="true" />
                      Confirmar dirección por WhatsApp a {primaryContact.nombre.split(' ')[0]}
                    </a>
                  )}
                </div>
              )}

              {locationState === 'denied_recorded' && (
                <div className="rounded-[16px] bg-[#DDF3F1] dark:bg-[#116A67] p-4 space-y-3 text-sm sm:text-base text-[#1F2937] dark:text-[#FFF7EE]">
                  <p className="font-semibold">
                    {sharedCoords?.direccion
                      ? `Avisamos a la familia del escaneo con ubicación aproximada por red: ${sharedCoords.direccion}.`
                      : 'Registramos y avisamos a la familia que escanearon la pulsera. Si permites el GPS, podemos enviar la dirección exacta de la calle.'}
                  </p>
                  <Button
                    variant="secondary"
                    size="md"
                    fullWidth
                    onClick={handleShareLocation}
                  >
                    <MapPin className="w-4 h-4" aria-hidden="true" />
                    Activar GPS para enviar dirección exacta
                  </Button>
                </div>
              )}
            </section>
          );

          return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
              {/* Columna izquierda: Identidad de la persona + ubicación opcional en escritorio */}
              <div className="lg:col-span-5 space-y-5">
                <ScrollReveal immediate variant="scale">
                  <section className="bg-white dark:bg-[#0B524F] rounded-[24px] p-6 sm:p-7 shadow-[var(--tq-sombra)] border border-transparent dark:border-[#DDF3F1]/15 text-center space-y-4">
                    <div className="flex justify-center">
                      <PersonAvatar
                        nombre={p.nombreCompleto || displayName}
                        fotoUrl={p.fotoUrl}
                        preset={p.avatarPreset}
                        size="xl"
                        modoPerdido={p.modoPerdido}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-center">
                        <StatusChip variant={p.modoPerdido ? 'modo_perdido' : 'activa'}>
                          {p.modoPerdido
                            ? 'Modo perdido'
                            : isPet
                              ? `${p.especieMascota || 'Mascota'} · Plaquita activa`
                              : 'Pulsera activa'}
                        </StatusChip>
                      </div>

                      <h1 className="text-[32px] font-extrabold text-[#1F2937] dark:text-[#FFF7EE] leading-[1.2] pt-1">
                        Soy {displayName}
                      </h1>

                      <p className="text-base text-[#6B7280] dark:text-[#CBEAE7] font-semibold">
                        {[
                          p.nombreCompleto && p.apodo && p.nombreCompleto !== p.apodo
                            ? p.nombreCompleto
                            : null,
                          isPet ? p.especieMascota : null,
                          isPet ? p.razaColor : null,
                          p.edad !== undefined ? `${p.edad} años` : null,
                          p.ciudad || null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>

                      <p className="text-base sm:text-lg font-bold text-[#0B6E6B] dark:text-[#7CE3DD] pt-1">
                        {isPet
                          ? 'Si me encontraste solo, llama a mi familia. ¡Gracias por cuidarme!'
                          : 'Si me encontraste, llama a mi familia. ¡Gracias!'}
                      </p>
                    </div>
                  </section>
                </ScrollReveal>

                <ScrollReveal variant="up" delay={120} className="hidden lg:block">
                  {locationSection}
                </ScrollReveal>
              </div>

              {/* Columna derecha: Contactos prioritarios + datos públicos en 18 px */}
              <div className="lg:col-span-7 space-y-5">
                {p.contactos.length > 0 && (
                  <section aria-labelledby="titulo-contactos" className="space-y-3">
                    <ScrollReveal immediate variant="up">
                      <h2 id="titulo-contactos" className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE] px-1">
                        ¿A quién llamamos?
                      </h2>
                    </ScrollReveal>

                    <div className="space-y-3">
                      {p.contactos.map((contact, idx) => (
                        <ScrollReveal key={contact.id} variant="up" delay={idx * 80}>
                          <div className="bg-white dark:bg-[#0B524F] rounded-[24px] p-5 sm:p-6 shadow-[var(--tq-sombra)] border border-transparent dark:border-[#DDF3F1]/15 space-y-3.5">
                          <div className="flex items-baseline justify-between gap-3 flex-wrap">
                            <div>
                              <p className="text-lg font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                                {contact.nombre}
                              </p>
                              <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7] font-semibold">
                                {contact.parentesco}
                                {idx === 0 ? ' · Contacto principal' : ''}
                              </p>
                            </div>
                            <span className="text-base font-bold text-[#1F2937] dark:text-[#FFF7EE] tabular-nums">
                              {contact.telefono}
                            </span>
                          </div>

                          <div className="space-y-2.5">
                            {/* Botón de acción Llamar = Coral #FF7A59 + Tinta #1F2937 */}
                            <a
                              href={`tel:${contact.telefono.replace(/\s+/g, '')}`}
                              className="w-full min-h-[60px] px-6 py-3.5 rounded-full text-lg font-extrabold bg-[#FF7A59] hover:bg-[#FF6944] text-[#1F2937] inline-flex items-center justify-center gap-2.5 transition-all duration-150 active:scale-[0.99] shadow-[0_8px_24px_rgba(255,122,89,0.22)]"
                            >
                              <Phone className="w-6 h-6 shrink-0" aria-hidden="true" />
                              <span>Llamar a {contact.nombre.split(' ')[0]}</span>
                            </a>

                            {/* Botón WhatsApp = Profundo #0B6E6B + blanco (y brisa alto contraste en oscuro) */}
                            <a
                              href={buildWhatsAppLink(contact.whatsapp, sharedCoords)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full min-h-[54px] px-6 py-3 rounded-full text-base sm:text-lg font-bold text-white bg-[#0B6E6B] hover:bg-[#095C5A] dark:bg-[#DDF3F1] dark:hover:bg-white dark:text-[#073C3A] inline-flex items-center justify-center gap-2.5 transition-all duration-150 active:scale-[0.99]"
                            >
                              <MessageCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
                              <span>Escribir por WhatsApp</span>
                            </a>
                          </div>
                          </div>
                        </ScrollReveal>
                      ))}
                    </div>
                  </section>
                )}

                {hasHealthInfo && (
                  <ScrollReveal variant="up" delay={100}>
                    <section className="bg-white dark:bg-[#0B524F] rounded-[24px] p-6 shadow-[var(--tq-sombra)] border border-transparent dark:border-[#DDF3F1]/15 space-y-4">
                    <div className="flex items-center gap-2.5">
                      <HeartPulse className="w-6 h-6 text-[#0B6E6B] dark:text-[#7CE3DD]" aria-hidden="true" />
                      <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                        {isPet ? 'Cuidados de la mascota y cómo ayudar' : 'Cuidados y cómo ayudar'}
                      </h2>
                    </div>

                    {p.instruccionesAyuda && (
                      <div className="rounded-[16px] bg-[#DDF3F1] dark:bg-[#116A67] p-4 sm:p-5 space-y-1.5">
                        <p className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#0B6E6B] dark:text-[#DDF3F1]">
                          <HelpCircle className="w-4 h-4" aria-hidden="true" />
                          {isPet ? 'Cómo acercarte o calmarme' : 'Cómo ayudarme o calmarme'}
                        </p>
                        <p className="text-[18px] text-[#1F2937] dark:text-[#FFF7EE] leading-[1.6] font-semibold">
                          {p.instruccionesAyuda}
                        </p>
                      </div>
                    )}

                    <dl className="divide-y divide-[#DDF3F1] dark:divide-[#DDF3F1]/15">
                      {((p.condiciones && p.condiciones.length > 0) || p.condicionTextoLibre) && (
                        <div className="py-3.5 first:pt-0">
                          <dt className="text-sm font-bold text-[#6B7280] dark:text-[#CBEAE7]">
                            {isPet ? 'Carácter y cuidados' : 'Condición o cuidado'}
                          </dt>
                          <dd className="text-[18px] font-bold text-[#1F2937] dark:text-[#FFF7EE] mt-1">
                            {[...(p.condiciones || []), p.condicionTextoLibre]
                              .filter(Boolean)
                              .join(' · ')}
                          </dd>
                        </div>
                      )}

                      {p.tipoSangre && (
                        <div className="py-3.5 flex items-baseline justify-between gap-4">
                          <dt className="text-sm font-bold text-[#6B7280] dark:text-[#CBEAE7]">
                            Tipo de sangre
                          </dt>
                          <dd className="text-[20px] font-extrabold text-[#B42331] dark:text-[#FFC857] tabular-nums">
                            {p.tipoSangre}
                          </dd>
                        </div>
                      )}

                      {p.alergias && (
                        <div className="py-3.5">
                          <dt className="text-sm font-bold text-[#6B7280] dark:text-[#CBEAE7]">
                            {isPet ? 'Alergias o alimentación' : 'Alergias'}
                          </dt>
                          <dd className="text-[18px] font-semibold text-[#1F2937] dark:text-[#FFF7EE] mt-1">
                            {p.alergias}
                          </dd>
                        </div>
                      )}

                      {p.medicamentos && (
                        <div className="py-3.5">
                          <dt className="text-sm font-bold text-[#6B7280] dark:text-[#CBEAE7]">
                            {isPet ? 'Medicamentos o vacunas' : 'Medicamentos'}
                          </dt>
                          <dd className="text-[18px] font-semibold text-[#1F2937] dark:text-[#FFF7EE] mt-1">
                            {p.medicamentos}
                          </dd>
                        </div>
                      )}

                      {p.epsSeguro && (
                        <div className="py-3.5 flex items-baseline justify-between gap-4 flex-wrap">
                          <dt className="text-sm font-bold text-[#6B7280] dark:text-[#CBEAE7]">
                            {isPet ? 'Veterinaria o seguro' : 'EPS o seguro'}
                          </dt>
                          <dd className="text-[18px] font-bold text-[#1F2937] dark:text-[#FFF7EE]">{p.epsSeguro}</dd>
                        </div>
                      )}

                      {p.notasImportantes && (
                        <div className="py-3.5 last:pb-0">
                          <dt className="text-sm font-bold text-[#6B7280] dark:text-[#CBEAE7]">Notas importantes</dt>
                          <dd className="text-[18px] text-[#1F2937] dark:text-[#FFF7EE] mt-1 leading-[1.6]">
                            {p.notasImportantes}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </section>
                  </ScrollReveal>
                )}

                <ScrollReveal variant="up" delay={120} className="lg:hidden">
                  {locationSection}
                </ScrollReveal>
              </div>
            </div>
          );
        })()}
      </main>

      {/* Pie mínimo oficial del manual */}
      <footer className="max-w-5xl w-full mx-auto px-4 pt-3 pb-8 text-center space-y-2">
        <div className="inline-flex items-center justify-center gap-2 text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE]">
          <TquidoSymbol
            size={24}
            ring={isDark ? '#FFFFFF' : '#0E9F9A'}
            aria-hidden="true"
          />
          <span>
            {result?.status === 'activa' && result.profile.tipoPerfil === 'mascota'
              ? 'Plaquita TQUiDO · Gracias por ayudar.'
              : 'Pulsera TQUiDO · Gracias por ayudar.'}
          </span>
        </div>
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[48px] px-4 inline-flex items-center justify-center text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD] hover:underline underline-offset-4 cursor-pointer"
          >
            ¿Quieres una para tu familia?
          </button>
        </div>
      </footer>
    </div>
  );
};

