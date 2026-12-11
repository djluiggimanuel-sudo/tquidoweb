import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellRing,
  Check,
  ExternalLink,
  Home,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Plus,
  QrCode,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  EmptyStateIllustration,
  PersonAvatar,
} from '../components/illustrations/FamilyIllustrations';
import { AssignedQrPreview } from '../components/ui/AssignedQrPreview';
import { Button } from '../components/ui/Button';
import { ScrollReveal } from '../components/ui/ScrollReveal';
import { StatusChip } from '../components/ui/StatusChip';
import { Toast } from '../components/ui/Toast';
import { TquidoLoader } from '../components/ui/TquidoLoader';
import {
  calculateAgeFromBirthDate,
  FamilyBraceletCardItem,
  getFamilyDashboardData,
  getNotificationsForUser,
  markAllNotificationsRead,
  markNotificationRead,
  toggleLostModeForUser,
} from '../services/braceletService';
import {
  buildMailtoScanAlertUrl,
  buildWhatsAppScanShareUrl,
  DevicePushStatus,
  getDevicePushStatus,
  sendTestWebPush,
  subscribeDeviceToWebPush,
} from '../services/notificationService';
import { Bracelet, FamilyNotification, User } from '../types/domain';

interface FamilyDashboardPageProps {
  user: User;
  onAddBracelet: (initialCode?: string) => void;
  onOpenDetail: (braceletId: string) => void;
  onOpenPublicProfile: (codigoPublico: string) => void;
  onOpenSettings: () => void;
  onLogout: () => void;
}

type MobileNavTab = 'inicio' | 'pulseras' | 'alertas' | 'ajustes';

export const FamilyDashboardPage: React.FC<FamilyDashboardPageProps> = ({
  user,
  onAddBracelet,
  onOpenDetail,
  onOpenPublicProfile,
  onOpenSettings,
  onLogout,
}) => {
  const [bracelets, setBracelets] = useState<FamilyBraceletCardItem[]>([]);
  const [assignedPending, setAssignedPending] = useState<Bracelet[]>([]);
  const [notifications, setNotifications] = useState<FamilyNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [devicePushStatus, setDevicePushStatus] = useState<DevicePushStatus | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [activeMobileTab, setActiveMobileTab] = useState<MobileNavTab>('inicio');
  const [togglingLostId, setTogglingLostId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const seenNotifMapRef = useRef<Map<string, string> | null>(null);

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 5000);
  }, []);

  const loadDashboard = useCallback(async () => {
    try {
      const [dashboardData, notifs] = await Promise.all([
        getFamilyDashboardData(),
        getNotificationsForUser(),
      ]);

      const nextMap = new Map<string, string>();
      for (const n of notifs) {
        const sig = `${n.ubicacionAproximada?.direccion || ''}|${n.ubicacionAproximada?.lat || ''}`;
        nextMap.set(n.id, sig);
      }

      if (seenNotifMapRef.current !== null) {
        const newlyUpdated = notifs.find((n) => {
          if (n.leida) return false;
          const prevSig = seenNotifMapRef.current!.get(n.id);
          const nextSig = nextMap.get(n.id) || '';
          return prevSig === undefined || (nextSig !== prevSig && Boolean(n.ubicacionAproximada?.direccion));
        });

        if (newlyUpdated) {
          const addr = newlyUpdated.ubicacionAproximada?.direccion;
          const noticeText = addr
            ? `Escaneo de ${newlyUpdated.profileName} en: ${addr}`
            : newlyUpdated.mensajeResumen;
          showToast('success', noticeText);
        }
      }
      seenNotifMapRef.current = nextMap;

      setBracelets(dashboardData.items);
      setAssignedPending(dashboardData.assignedPending || []);
      setNotifications(notifs);
    } catch {
      // Mantener último estado si hay error temporal
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboard();
    const timer = window.setInterval(loadDashboard, 8000);
    return () => window.clearInterval(timer);
  }, [loadDashboard]);

  const refreshPushStatus = useCallback(async () => {
    try {
      const status = await getDevicePushStatus();
      setDevicePushStatus(status);
    } catch {
      // Silencioso si el estado push no está disponible
    }
  }, []);

  useEffect(() => {
    void refreshPushStatus();
  }, [refreshPushStatus]);

  const unreadCount = notifications.filter((n) => !n.leida).length;

  const handleEnablePush = async () => {
    setPushBusy(true);
    try {
      const res = await subscribeDeviceToWebPush();
      await refreshPushStatus();
      showToast(res.ok ? 'success' : 'error', res.message);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'No pudimos activar las notificaciones push en este dispositivo.'
      );
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestPush = async () => {
    setPushBusy(true);
    try {
      const res = await sendTestWebPush();
      await refreshPushStatus();
      if (res.sent > 0) {
        showToast(
          'success',
          `Enviamos la prueba push a ${res.sent} ${res.sent === 1 ? 'dispositivo' : 'dispositivos'}.`
        );
      } else {
        showToast('error', 'No se pudo entregar la prueba. Vuelve a activar el permiso en este celular.');
      }
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Error enviando prueba push.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleQuickToggleLostMode = async (item: FamilyBraceletCardItem) => {
    const nextState = !item.profile.modoPerdido;
    const isPet = item.profile.tipoPerfil === 'mascota';
    setTogglingLostId(item.profile.id);
    try {
      await toggleLostModeForUser(
        item.profile.id,
        nextState,
        item.profile.mensajePerdido ||
          (isPet
            ? 'Estoy perdido, por favor llama a mi familia humana'
            : 'Estoy perdido, por favor llama a mi familia')
      );
      await loadDashboard();
      showToast(
        'success',
        nextState
          ? isPet
            ? 'Modo perdido activado. Avisaremos a tu familia cada vez que escaneen la plaquita.'
            : 'Modo perdido activado. Avisaremos a tu familia cada vez que escaneen la pulsera.'
          : '¡Listo! Guardamos los cambios.'
      );
    } catch {
      showToast('error', 'Algo salió mal. Inténtalo de nuevo en un momento.');
    } finally {
      setTogglingLostId(null);
    }
  };

  const scrollToSection = (tab: MobileNavTab, elementId?: string) => {
    setActiveMobileTab(tab);
    if (elementId) {
      const el = document.getElementById(elementId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-36 md:pb-16 space-y-8">
        {/* Encabezado: Saludo Hola, [nombre] */}
        <ScrollReveal immediate variant="up">
          <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">Panel familiar TQUiDO</p>
              <h1 className="text-[28px] sm:text-[34px] font-extrabold text-[#1F2937] dark:text-[#FFF7EE] leading-tight">
                Hola, {user.nombre.split(' ')[0]}
              </h1>
              <p className="text-base text-[#6B7280] dark:text-[#CBEAE7]">
                Cuidamos a quien más quieres — personas y mascotas — desde un solo lugar.
              </p>
            </div>

            <div className="hidden md:flex flex-wrap items-center gap-2.5">
              {assignedPending.length > 0 && (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => onAddBracelet(assignedPending[0].codigoPublico)}
                >
                  <Plus className="w-5 h-5" aria-hidden="true" />
                  Completar ficha ({assignedPending.length})
                </Button>
              )}
              <Button variant="secondary" onClick={onOpenSettings}>
                <Settings className="w-4 h-4" aria-hidden="true" />
                Configuración y ayuda
              </Button>
              <Button variant="secondary" onClick={onLogout}>
                <LogOut className="w-4 h-4" aria-hidden="true" />
                Salir
              </Button>
            </div>
          </section>
        </ScrollReveal>

        {/* Alertas recientes arriba (Sección 5 del manual) */}
        <ScrollReveal variant="up" delay={60}>
          <section
            id="mis-alertas"
            aria-labelledby="titulo-alertas"
            className="tq-card p-6 sm:p-7 space-y-4"
          >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-[16px] bg-[#DDF3F1] dark:bg-[#116A67] text-[#0B6E6B] dark:text-[#DDF3F1] flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 id="titulo-alertas" className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE] flex flex-wrap items-center gap-2">
                  <span>Alertas recientes</span>
                  {unreadCount > 0 && (
                    <StatusChip variant="aviso" className="tabular-nums">
                      {unreadCount} sin leer
                    </StatusChip>
                  )}
                </h2>
                <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7]">
                  Cada escaneo genera un aviso aquí y puedes reenviarlo por WhatsApp o correo.
                </p>
              </div>
            </div>

            {unreadCount > 0 && (
              <Button
                variant="secondary"
                onClick={async () => {
                  await markAllNotificationsRead();
                  await loadDashboard();
                }}
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                Marcar todo como visto
              </Button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="text-base text-[#6B7280] dark:text-[#CBEAE7] py-2">
              Todavía no hay avisos de escaneos en tus pulseras.
            </p>
          ) : (
            <div className="divide-y divide-[#DDF3F1] dark:divide-[#DDF3F1]/15">
              {notifications.slice(0, 5).map((n) => (
                <div
                  key={n.id}
                  className={`py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                    !n.leida ? 'bg-[#FFF7EE] dark:bg-[#094644] -mx-3 px-4 rounded-[16px]' : ''
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusChip variant={n.modoPerdido ? 'modo_perdido' : 'activa'}>
                        {n.modoPerdido ? 'Modo perdido' : 'Escaneo'}
                      </StatusChip>
                      {!n.leida && <StatusChip variant="aviso">Nuevo</StatusChip>}
                      <span className="text-sm text-[#6B7280] dark:text-[#CBEAE7] font-semibold tabular-nums">
                        {new Date(n.fechaHora).toLocaleString('es-CO', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                    <p className="text-base font-bold text-[#1F2937] dark:text-[#FFF7EE]">{n.mensajeResumen}</p>
                    {n.ubicacionAproximada && (
                      <div className="space-y-1">
                        <a
                          href={`https://maps.google.com/?q=${n.ubicacionAproximada.lat},${n.ubicacionAproximada.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-start gap-1.5 text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD] hover:underline"
                        >
                          <MapPin className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>
                            {n.ubicacionAproximada.direccion
                              ? `${n.ubicacionAproximada.direccion} · Ver en mapa`
                              : `Ver ubicación aproximada (${n.ubicacionAproximada.lat}, ${n.ubicacionAproximada.lng})`}
                          </span>
                        </a>
                        {n.ubicacionAproximada.direccion && (
                          <p className="text-xs text-[#6B7280] dark:text-[#CBEAE7] tabular-nums">
                            Coordenadas: {n.ubicacionAproximada.lat}, {n.ubicacionAproximada.lng}
                            {n.ubicacionAproximada.fuente === 'red' ? ' · Aproximada por red' : ''}
                          </p>
                        )}
                      </div>
                    )}
                    {n.canalesEnviados && n.canalesEnviados.length > 0 && (
                      <p className="text-xs text-[#6B7280] dark:text-[#CBEAE7]">
                        Enviado automáticamente a: {n.canalesEnviados.join(' · ')}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                      href={buildWhatsAppScanShareUrl({
                        phone: user.notificationPreferences?.whatsappAvisos || user.telefono,
                        personName: n.profileName,
                        fechaHoraIso: n.fechaHora,
                        modoPerdido: n.modoPerdido,
                        ubicacion: n.ubicacionAproximada,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[48px] px-4 rounded-full bg-[#0B6E6B] hover:bg-[#095C5A] dark:bg-[#DDF3F1] dark:hover:bg-[#CBEAE7] text-white dark:text-[#073C3A] text-sm font-bold inline-flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-4 h-4" aria-hidden="true" />
                      Avisar WhatsApp
                    </a>
                    <a
                      href={buildMailtoScanAlertUrl({
                        email: user.notificationPreferences?.emailAvisos || user.correo,
                        personName: n.profileName,
                        fechaHoraIso: n.fechaHora,
                        modoPerdido: n.modoPerdido,
                        ubicacion: n.ubicacionAproximada,
                      })}
                      className="min-h-[48px] px-4 rounded-full bg-white dark:bg-transparent border-2 border-[#0B6E6B] dark:border-[#DDF3F1] text-[#0B6E6B] dark:text-[#FFF7EE] text-sm font-bold inline-flex items-center gap-1.5 hover:bg-[#DDF3F1]/60 dark:hover:bg-[#116A67]"
                    >
                      <Mail className="w-4 h-4" aria-hidden="true" />
                      Correo
                    </a>
                    {!n.leida && (
                      <button
                        type="button"
                        onClick={async () => {
                          await markNotificationRead(n.id);
                          await loadDashboard();
                        }}
                        className="min-h-[48px] px-4 rounded-full text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD] hover:bg-[#DDF3F1] dark:hover:bg-[#116A67] cursor-pointer"
                      >
                        Marcar vista
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          </section>
        </ScrollReveal>

        {/* Banner de activación y estado real de notificaciones Push al celular */}
        {devicePushStatus && (devicePushStatus.supported || devicePushStatus.needsIosHomeScreen) && (
          <ScrollReveal variant="up" delay={90}>
            <section className="rounded-[24px] bg-[#DDF3F1] dark:bg-[#116A67] p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-[16px] bg-white dark:bg-[#073C3A] text-[#0B6E6B] dark:text-[#7CE3DD] flex items-center justify-center shrink-0">
                  <BellRing className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <p className="font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                    {devicePushStatus.deviceSubscribed
                      ? 'Notificaciones push activas en este celular'
                      : 'Recibe notificaciones push en tu celular al instante'}
                  </p>
                  <p className="text-sm text-[#1F2937]/80 dark:text-[#CBEAE7]">
                    {devicePushStatus.deviceSubscribed
                      ? `Cada escaneo de tus QR llegará directo a este teléfono (incluso con la app cerrada). ${devicePushStatus.serverSubscribedCount} ${devicePushStatus.serverSubscribedCount === 1 ? 'dispositivo vinculado' : 'dispositivos vinculados'} a tu cuenta.`
                      : devicePushStatus.needsIosHomeScreen
                        ? 'En iPhone/iPad: abre el menú Compartir de Safari → "Agregar a pantalla de inicio" y entra desde ese ícono para recibir push.'
                        : devicePushStatus.permission === 'denied'
                          ? 'El navegador tiene bloqueadas las notificaciones; habilítalas en el candado de la barra de dirección para recibir push aquí.'
                          : 'Activa este celular como receptor exclusivo de los códigos QR que administras, aunque tengas TQUiDO cerrado.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {devicePushStatus.deviceSubscribed ? (
                  <Button variant="secondary" onClick={handleTestPush} disabled={pushBusy}>
                    Enviar push de prueba
                  </Button>
                ) : (
                  devicePushStatus.permission !== 'denied' &&
                  !devicePushStatus.needsIosHomeScreen && (
                    <Button variant="primary" onClick={handleEnablePush} disabled={pushBusy}>
                      Activar push en este celular
                    </Button>
                  )
                )}
              </div>
            </section>
          </ScrollReveal>
        )}

        {/* Pulseras / plaquitas asignadas pendientes de completar ficha */}
        {assignedPending.length > 0 && (
          <ScrollReveal variant="up" delay={110}>
            <section
              aria-labelledby="titulo-asignadas-pendientes"
              className="tq-card p-6 sm:p-7 space-y-4 border-2 border-[#FF7A59]/45 dark:border-[#FF7A59]/55"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wide text-[#0B6E6B] dark:text-[#7CE3DD]">
                    Listas para estrenar
                  </p>
                  <h2
                    id="titulo-asignadas-pendientes"
                    className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]"
                  >
                    Pulseras o plaquitas asignadas a tu cuenta ({assignedPending.length})
                  </h2>
                  <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7]">
                    Estos códigos QR ya están vinculados a tu compra. Completa los datos de cada persona o mascota para activarlos.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {assignedPending.map((b) => (
                  <article
                    key={b.id}
                    className="rounded-[20px] bg-[#FFF7EE] dark:bg-[#094644] p-4 flex flex-col justify-between gap-4 border border-[#0B6E6B]/15 dark:border-[#DDF3F1]/15"
                  >
                    <div className="flex items-center gap-3.5">
                      <AssignedQrPreview
                        codigoPublico={b.codigoPublico}
                        personName="Código QR listo"
                        sizeClass="w-20 h-20"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <StatusChip variant="aviso" icon={<QrCode className="w-3.5 h-3.5" aria-hidden="true" />}>
                          Listo para activar
                        </StatusChip>
                        <p className="font-mono font-extrabold text-sm text-[#1F2937] dark:text-[#FFF7EE] break-all">
                          {b.codigoPublico}
                        </p>
                        <p className="text-xs text-[#6B7280] dark:text-[#CBEAE7] truncate">
                          {b.lote}
                        </p>
                      </div>
                    </div>

                    <Button
                      variant="coral"
                      fullWidth
                      onClick={() => onAddBracelet(b.codigoPublico)}
                    >
                      <span>Completar ficha y activar</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Button>
                  </article>
                ))}
              </div>
            </section>
          </ScrollReveal>
        )}

        {/* Cuadrícula de pulseras administradas */}
        <section id="mis-pulseras" aria-labelledby="titulo-mis-pulseras" className="space-y-4">
          <ScrollReveal variant="up" className="flex items-baseline justify-between gap-3">
            <h2 id="titulo-mis-pulseras" className="text-xl sm:text-2xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
              Tus personas y mascotas protegidas ({bracelets.length})
            </h2>
          </ScrollReveal>

          {loading ? (
            <TquidoLoader />
          ) : bracelets.length === 0 ? (
            assignedPending.length === 0 && (
              <div className="tq-card p-8 sm:p-12 text-center space-y-5">
                <EmptyStateIllustration />
                <div className="space-y-2 max-w-md mx-auto">
                  <h3 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                    Aún no tienes pulseras o plaquitas asignadas
                  </h3>
                  <p className="text-base text-[#6B7280] dark:text-[#CBEAE7]">
                    Los códigos QR son asignados a tu cuenta por nuestro equipo administrador al adquirir tu pulsera o plaquita. Apenas recibas uno, aparecerá aquí para que completes y edites su ficha cuando quieras.
                  </p>
                </div>
                <div>
                  <Button variant="secondary" size="lg" onClick={() => loadDashboard()}>
                    <RefreshCw className="w-5 h-5" aria-hidden="true" />
                    Actualizar panel
                  </Button>
                </div>
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {bracelets.map((item, idx) => {
                const { bracelet, profile, permiso, lastScan, scanCount } = item;
                const edad = calculateAgeFromBirthDate(profile.fechaNacimiento);
                const isPet = profile.tipoPerfil === 'mascota';
                const isLostMode = bracelet.estado === 'activa' && profile.modoPerdido;
                const isDeactivated =
                  bracelet.estado === 'desactivada' || bracelet.estado === 'perdida';

                return (
                  <ScrollReveal
                    key={bracelet.id}
                    variant="up"
                    delay={(idx % 3) * 75}
                    className="h-full"
                  >
                    <article
                      className={`h-full tq-card p-6 flex flex-col justify-between gap-5 transition-transform duration-200 hover:-translate-y-0.5 ${
                        isLostMode ? 'ring-2 ring-[#B42331]/40 dark:ring-[#FF7A59]/70' : ''
                      }`}
                    >
                    <div className="space-y-4">
                      <div className="flex items-start gap-4">
                        <PersonAvatar
                          nombre={profile.nombreCompleto}
                          fotoUrl={profile.fotoUrl}
                          preset={profile.avatarPreset}
                          size="lg"
                          modoPerdido={isLostMode}
                        />

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <StatusChip
                            variant={
                              isLostMode
                                ? 'modo_perdido'
                                : isDeactivated
                                  ? 'desactivada'
                                  : 'activa'
                            }
                            icon={
                              isLostMode ? (
                                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              )
                            }
                          >
                            {isLostMode
                              ? 'Modo perdido'
                              : isDeactivated
                                ? 'Desactivada'
                                : 'Activa'}
                          </StatusChip>

                          <h3 className="text-lg sm:text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE] truncate">
                            {profile.nombreCompleto}
                          </h3>

                          <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7] font-semibold">
                            {[
                              isPet ? profile.especieMascota || 'Mascota' : null,
                              edad !== undefined ? `${edad} años` : null,
                              profile.ciudad,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>

                          {permiso === 'co-administrador' && (
                            <p className="inline-flex items-center gap-1 text-xs font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">
                              <Users className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Co-administrador</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="rounded-[16px] bg-[#FFF7EE] dark:bg-[#094644] px-3.5 py-3 text-sm text-[#1F2937] dark:text-[#FFF7EE] flex items-center gap-3.5">
                        <AssignedQrPreview
                          codigoPublico={bracelet.codigoPublico}
                          personName={profile.nombreCompleto}
                          sizeClass="w-20 h-20"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="font-bold leading-snug">
                            Último escaneo:{' '}
                            <span className="font-semibold text-[#6B7280] dark:text-[#CBEAE7] tabular-nums block sm:inline">
                              {lastScan
                                ? new Date(lastScan.fechaHora).toLocaleString('es-CO', {
                                    dateStyle: 'medium',
                                    timeStyle: 'short',
                                  })
                                : 'Sin escaneos aún'}
                            </span>
                          </p>
                          {lastScan?.ubicacionAproximada?.direccion && (
                            <p className="text-xs text-[#1F2937] dark:text-[#FFF7EE] font-semibold flex items-start gap-1">
                              <MapPin className="w-3.5 h-3.5 text-[#0B6E6B] dark:text-[#7CE3DD] shrink-0 mt-0.5" aria-hidden="true" />
                              <span className="line-clamp-2">{lastScan.ubicacionAproximada.direccion}</span>
                            </p>
                          )}
                          <p className="text-xs text-[#6B7280] dark:text-[#CBEAE7] tabular-nums">
                            {scanCount} escaneo(s)
                          </p>
                          <p className="text-xs font-mono font-bold text-[#0B6E6B] dark:text-[#7CE3DD] break-all">
                            QR: {bracelet.codigoPublico}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Acciones rápidas: Ver ficha, Modo perdido */}
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-2 gap-2.5">
                        <Button
                          variant="primary"
                          onClick={() => onOpenDetail(bracelet.id)}
                          className="w-full"
                        >
                          Ver ficha
                        </Button>
                        <Button
                          variant={isLostMode ? 'danger' : 'secondary'}
                          disabled={isDeactivated || togglingLostId === profile.id}
                          onClick={() => handleQuickToggleLostMode(item)}
                          className="w-full px-3 text-sm"
                        >
                          {isLostMode ? 'Quitar alerta' : 'Modo perdido'}
                        </Button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenPublicProfile(bracelet.codigoPublico)}
                        className="w-full min-h-[48px] px-4 rounded-full text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD] hover:bg-[#DDF3F1]/70 dark:hover:bg-[#116A67] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <span>Ver página pública del QR</span>
                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                  </ScrollReveal>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Botón flotante para completar ficha cuando hay QR asignado por el administrador */}
      {assignedPending.length > 0 && (
        <button
          type="button"
          onClick={() => onAddBracelet(assignedPending[0].codigoPublico)}
          aria-label="Completar ficha de QR asignado"
          className="fixed bottom-20 right-4 md:bottom-8 md:right-8 z-30 min-h-[52px] px-5 rounded-full bg-[#FF7A59] hover:bg-[#FF6944] text-[#1F2937] font-extrabold text-base shadow-[0_8px_24px_rgba(31,41,55,0.22)] inline-flex items-center gap-2 transition-transform active:scale-[0.98] cursor-pointer"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
          <span>Completar ficha ({assignedPending.length})</span>
        </button>
      )}

      {/* Navegación móvil inferior fija con 4 íconos y etiqueta: Inicio, Pulseras, Alertas, Ajustes */}
      <nav
        aria-label="Navegación familiar en celular"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white dark:bg-[#062F2D] border-t border-[#DDF3F1] dark:border-[#DDF3F1]/15 px-2 py-1.5 grid grid-cols-4 gap-1"
      >
        <button
          type="button"
          aria-current={activeMobileTab === 'inicio' ? 'page' : undefined}
          onClick={() => scrollToSection('inicio')}
          className="min-h-[50px] rounded-[16px] flex flex-col items-center justify-center gap-0.5 text-xs font-bold cursor-pointer"
        >
          <span
            className={`px-3.5 py-1 rounded-full ${
              activeMobileTab === 'inicio'
                ? 'bg-[#DDF3F1] text-[#0B6E6B] dark:bg-[#116A67] dark:text-[#FFF7EE]'
                : 'text-[#6B7280] dark:text-[#CBEAE7]'
            }`}
          >
            <Home className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className={activeMobileTab === 'inicio' ? 'text-[#0B6E6B] dark:text-[#7CE3DD]' : 'text-[#6B7280] dark:text-[#CBEAE7]'}>
            Inicio
          </span>
        </button>

        <button
          type="button"
          aria-current={activeMobileTab === 'pulseras' ? 'page' : undefined}
          onClick={() => scrollToSection('pulseras', 'mis-pulseras')}
          className="min-h-[50px] rounded-[16px] flex flex-col items-center justify-center gap-0.5 text-xs font-bold cursor-pointer"
        >
          <span
            className={`px-3.5 py-1 rounded-full ${
              activeMobileTab === 'pulseras'
                ? 'bg-[#DDF3F1] text-[#0B6E6B] dark:bg-[#116A67] dark:text-[#FFF7EE]'
                : 'text-[#6B7280] dark:text-[#CBEAE7]'
            }`}
          >
            <QrCode className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className={activeMobileTab === 'pulseras' ? 'text-[#0B6E6B] dark:text-[#7CE3DD]' : 'text-[#6B7280] dark:text-[#CBEAE7]'}>
            Pulseras
          </span>
        </button>

        <button
          type="button"
          aria-current={activeMobileTab === 'alertas' ? 'page' : undefined}
          aria-label={unreadCount > 0 ? `Alertas (${unreadCount} sin leer)` : 'Alertas'}
          onClick={() => scrollToSection('alertas', 'mis-alertas')}
          className="min-h-[50px] rounded-[16px] flex flex-col items-center justify-center gap-0.5 text-xs font-bold cursor-pointer relative"
        >
          <span
            className={`px-3.5 py-1 rounded-full relative ${
              activeMobileTab === 'alertas'
                ? 'bg-[#DDF3F1] text-[#0B6E6B] dark:bg-[#116A67] dark:text-[#FFF7EE]'
                : 'text-[#6B7280] dark:text-[#CBEAE7]'
            }`}
          >
            <Bell className="w-5 h-5" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#B42331] text-white text-[11px] font-extrabold leading-none flex items-center justify-center tabular-nums">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </span>
          <span className={activeMobileTab === 'alertas' ? 'text-[#0B6E6B] dark:text-[#7CE3DD]' : 'text-[#6B7280] dark:text-[#CBEAE7]'}>
            Alertas
          </span>
        </button>

        <button
          type="button"
          aria-current={activeMobileTab === 'ajustes' ? 'page' : undefined}
          onClick={() => {
            setActiveMobileTab('ajustes');
            onOpenSettings();
          }}
          className="min-h-[50px] rounded-[16px] flex flex-col items-center justify-center gap-0.5 text-xs font-bold cursor-pointer"
        >
          <span
            className={`px-3.5 py-1 rounded-full ${
              activeMobileTab === 'ajustes'
                ? 'bg-[#DDF3F1] text-[#0B6E6B] dark:bg-[#116A67] dark:text-[#FFF7EE]'
                : 'text-[#6B7280] dark:text-[#CBEAE7]'
            }`}
          >
            <Settings className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className={activeMobileTab === 'ajustes' ? 'text-[#0B6E6B] dark:text-[#7CE3DD]' : 'text-[#6B7280] dark:text-[#CBEAE7]'}>
            Ajustes
          </span>
        </button>
      </nav>

      {/* Toast en esquina inferior (encima del botón flotante en móvil) */}
      {toast && (
        <Toast
          type={toast.type}
          message={toast.text}
          onClose={() => setToast(null)}
          className="bottom-36 md:bottom-24"
        />
      )}
    </>
  );
};
