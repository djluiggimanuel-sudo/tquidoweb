import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  CheckCircle2,
  HelpCircle,
  KeyRound,
  MessageCircle,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import { PWAInstallButton } from '../components/pwa/PWAInstallButton';
import { Button } from '../components/ui/Button';
import { useTheme } from '../hooks/useTheme';
import {
  changeUserPassword,
  deleteAccountAndData,
  updateUserNotificationPreferences,
} from '../services/authService';
import {
  DevicePushStatus,
  getDevicePushStatus,
  sendTestWebPush,
  subscribeDeviceToWebPush,
  unsubscribeDeviceFromWebPush,
} from '../services/notificationService';
import { User } from '../types/domain';

interface SettingsHelpPageProps {
  user: User;
  onBack: () => void;
  onAccountDeleted: () => void;
}

export const SettingsHelpPage: React.FC<SettingsHelpPageProps> = ({
  user,
  onBack,
  onAccountDeleted,
}) => {
  const { isDark, toggleTheme } = useTheme();
  const [nombre, setNombre] = useState(user.nombre);
  const [telefono, setTelefono] = useState(user.telefono);
  const [emailAvisos, setEmailAvisos] = useState(
    user.notificationPreferences?.emailAvisos || user.correo
  );
  const [whatsappAvisos, setWhatsappAvisos] = useState(
    user.notificationPreferences?.whatsappAvisos || user.telefono
  );
  const [pushEnabled, setPushEnabled] = useState(
    user.notificationPreferences?.pushEnabled ?? true
  );
  const [profileSaved, setProfileSaved] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [passMsg, setPassMsg] = useState('');
  const [passErr, setPassErr] = useState('');

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [devicePush, setDevicePush] = useState<DevicePushStatus | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  React.useEffect(() => {
    void getDevicePushStatus().then(setDevicePush).catch(() => undefined);
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateUserNotificationPreferences({
        nombre,
        telefono,
        emailAvisos,
        whatsappAvisos,
        pushEnabled,
      });
      setProfileSaved(true);
      window.setTimeout(() => setProfileSaved(false), 3000);
    } catch {
      // Error manejado silenciosamente si falla
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg('');
    setPassErr('');
    try {
      await changeUserPassword(newPassword);
      setNewPassword('');
      setPassMsg('¡Listo! Guardamos tu nueva contraseña.');
    } catch (err) {
      setPassErr(err instanceof Error ? err.message : 'Algo salió mal. Inténtalo de nuevo en un momento.');
    }
  };

  const handleEnablePush = async () => {
    setPushBusy(true);
    setPushFeedback(null);
    try {
      const res = await subscribeDeviceToWebPush();
      const refreshed = await getDevicePushStatus();
      setDevicePush(refreshed);
      if (res.ok) {
        setPushEnabled(true);
      }
      setPushFeedback({ ok: res.ok, text: res.message });
    } catch (err) {
      setPushFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'No pudimos activar el push en este celular.',
      });
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePushOnDevice = async () => {
    setPushBusy(true);
    setPushFeedback(null);
    try {
      const res = await unsubscribeDeviceFromWebPush();
      const refreshed = await getDevicePushStatus();
      setDevicePush(refreshed);
      if (res.subscribedCount === 0) {
        setPushEnabled(false);
      }
      setPushFeedback({
        ok: true,
        text: 'Desactivamos las notificaciones push en este dispositivo.',
      });
    } catch (err) {
      setPushFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'No pudimos desvincular este dispositivo.',
      });
    } finally {
      setPushBusy(false);
    }
  };

  const handleSendPushTest = async () => {
    setPushBusy(true);
    setPushFeedback(null);
    try {
      const res = await sendTestWebPush();
      const refreshed = await getDevicePushStatus();
      setDevicePush(refreshed);
      setPushFeedback({
        ok: res.sent > 0,
        text:
          res.sent > 0
            ? `¡Prueba enviada a ${res.sent} ${res.sent === 1 ? 'dispositivo' : 'dispositivos'}!`
            : 'No pudimos entregar la prueba. Vuelve a activar push en este dispositivo.',
      });
    } catch (err) {
      setPushFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'No pudimos enviar la prueba push.',
      });
    } finally {
      setPushBusy(false);
    }
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Button variant="secondary" onClick={onBack}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Volver al panel
        </Button>
      </div>

      <header className="space-y-1">
        <h1 className="text-2xl sm:text-[32px] font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
          Configuración y ayuda
        </h1>
        <p className="text-base text-[#6B7280] dark:text-[#CBEAE7]">
          Actualiza tus datos, preferencias de aviso al escanear, apariencia, contraseña y derechos de privacidad.
        </p>
      </header>

      {/* Apariencia (Turquesa oscuro / Crema claro) */}
      <section className="tq-card p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
            Apariencia de TQUiDO
          </h2>
          <p className="text-sm sm:text-base text-[#6B7280] dark:text-[#CBEAE7]">
            Alterna entre el modo turquesa oscuro de marca y el modo claro crema.
          </p>
        </div>
        <Button type="button" variant="secondary" onClick={toggleTheme}>
          {isDark ? (
            <>
              <Sun className="w-4 h-4 text-[#FFC857]" aria-hidden="true" />
              Cambiar a modo claro crema
            </>
          ) : (
            <>
              <Moon className="w-4 h-4" aria-hidden="true" />
              Cambiar a turquesa oscuro
            </>
          )}
        </Button>
      </section>

      {/* Perfil y preferencias de notificación */}
      <section className="tq-card p-6 sm:p-8 space-y-5">
        <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
          Tu perfil y avisos de escaneo
        </h2>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-name" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                Nombre completo
              </label>
              <input
                id="set-name"
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="tq-input"
              />
            </div>

            <div>
              <label htmlFor="set-tel" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                Teléfono principal
              </label>
              <input
                id="set-tel"
                type="tel"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                className="tq-input tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="set-mail" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                Correo para avisos
              </label>
              <input
                id="set-mail"
                type="email"
                value={emailAvisos}
                onChange={(e) => setEmailAvisos(e.target.value)}
                className="tq-input"
              />
            </div>

            <div>
              <label htmlFor="set-wa" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                WhatsApp para reenvío de avisos
              </label>
              <input
                id="set-wa"
                type="tel"
                value={whatsappAvisos}
                onChange={(e) => setWhatsappAvisos(e.target.value)}
                className="tq-input tabular-nums"
              />
            </div>
          </div>

          <div className="rounded-[16px] bg-[#DDF3F1]/75 dark:bg-[#116A67] p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Bell className="w-5 h-5 text-[#0B6E6B] dark:text-[#7CE3DD] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-bold text-[#1F2937] dark:text-[#FFF7EE]">Notificaciones push al celular</p>
                  <p className="text-sm text-[#1F2937]/80 dark:text-[#CBEAE7]">
                    {devicePush?.deviceSubscribed
                      ? `Activas en este celular (${devicePush.serverSubscribedCount} ${devicePush.serverSubscribedCount === 1 ? 'dispositivo conectado' : 'dispositivos conectados'} a tu cuenta).`
                      : devicePush?.needsIosHomeScreen
                        ? 'En iPhone/iPad: agrega TQUiDO a la pantalla de inicio desde Compartir → Agregar a inicio y ábrela desde allí.'
                        : devicePush?.permission === 'denied'
                          ? 'Bloqueadas en el navegador (habilítalas desde los ajustes del sitio).'
                          : devicePush && !devicePush.supported
                            ? 'No soportadas en este navegador (usa WhatsApp o correo).'
                            : 'Desactivadas en este dispositivo. Actívalas para recibir avisos aunque cierres la app.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {devicePush?.deviceSubscribed ? (
                  <>
                    <Button type="button" variant="secondary" onClick={handleSendPushTest} disabled={pushBusy}>
                      Enviar prueba
                    </Button>
                    <Button type="button" variant="secondary" onClick={handleDisablePushOnDevice} disabled={pushBusy}>
                      Desactivar aquí
                    </Button>
                  </>
                ) : (
                  devicePush?.supported &&
                  devicePush.permission !== 'denied' &&
                  !devicePush.needsIosHomeScreen && (
                    <Button type="button" variant="secondary" onClick={handleEnablePush} disabled={pushBusy}>
                      Activar push aquí
                    </Button>
                  )
                )}
                <label className="inline-flex items-center gap-2 text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] cursor-pointer min-h-[48px] pl-1">
                  <input
                    type="checkbox"
                    checked={pushEnabled}
                    onChange={(e) => setPushEnabled(e.target.checked)}
                    className="w-5 h-5 accent-[#0B6E6B] dark:accent-[#FF7A59]"
                  />
                  Recibir avisos push
                </label>
              </div>
            </div>
            {pushFeedback && (
              <p
                role="status"
                className={`text-sm font-bold px-3.5 py-2 rounded-[12px] ${
                  pushFeedback.ok
                    ? 'bg-[#DCF5E8] text-[#14633F]'
                    : 'bg-[#FDE4E6] text-[#A3222D]'
                }`}
              >
                {pushFeedback.text}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="primary">
              Guardar cambios
            </Button>
            {profileSaved && (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[16px] bg-[#DCF5E8] text-sm font-bold text-[#14633F]"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                ¡Listo! Guardamos los cambios.
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Cambio de contraseña */}
      <section className="tq-card p-6 sm:p-8 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-[#0B6E6B] dark:text-[#7CE3DD]" aria-hidden="true" />
          <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
            Cambiar contraseña
          </h2>
        </div>

        <form onSubmit={handlePasswordChange} className="space-y-2">
          <label
            htmlFor="set-new-password"
            className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE]"
          >
            Nueva contraseña (mínimo 6 caracteres)
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="set-new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Escribe tu nueva contraseña"
              className="tq-input flex-1"
            />
            <Button type="submit" variant="secondary">
              Actualizar contraseña
            </Button>
          </div>
        </form>
        {passMsg && (
          <p
            role="status"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#14633F] bg-[#DCF5E8] px-4 py-2.5 rounded-[16px]"
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            {passMsg}
          </p>
        )}
        {passErr && (
          <p
            role="alert"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#A3222D] bg-[#FDE4E6] px-4 py-2.5 rounded-[16px]"
          >
            <AlertCircle className="w-4 h-4" aria-hidden="true" />
            {passErr}
          </p>
        )}
      </section>

      {/* Soporte por WhatsApp y ayuda rápida */}
      <section className="tq-card p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-lg font-extrabold text-[#1F2937] dark:text-[#FFF7EE] flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#0B6E6B] dark:text-[#7CE3DD]" aria-hidden="true" />
            ¿Necesitas ayuda con tu pulsera?
          </p>
          <p className="text-sm sm:text-base text-[#6B7280] dark:text-[#CBEAE7]">
            Nuestro equipo de soporte en Colombia responde por WhatsApp para ayudarte paso a paso.
          </p>
        </div>
        <a
          href="https://wa.me/573105550199?text=Hola%20TQUiDO%2C%20necesito%20ayuda%20con%20mi%20pulsera."
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[48px] px-6 rounded-full bg-[#0B6E6B] hover:bg-[#095C5A] dark:bg-[#DDF3F1] dark:hover:bg-[#CBEAE7] text-white dark:text-[#073C3A] font-bold inline-flex items-center gap-2 shrink-0"
        >
          <MessageCircle className="w-5 h-5" aria-hidden="true" />
          Soporte por WhatsApp
        </a>
      </section>

      {/* Instalación como app (PWA) */}
      <section className="tq-card p-6 sm:p-8 space-y-4">
        <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
          Instalar en tu celular (PWA)
        </h2>
        <PWAInstallButton variant="card" />
      </section>

      {/* Consentimiento Ley 1581 y eliminación de cuenta */}
      <section className="tq-card p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#0B6E6B] dark:text-[#7CE3DD] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1.5">
            <h2 className="text-lg font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
              Tu consentimiento y derechos (Ley 1581 de 2012)
            </h2>
            <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7] tabular-nums">
              Consentimiento registrado el{' '}
              {new Date(user.consentimientoAceptado.fecha).toLocaleString('es-CO')} · Versión{' '}
              {user.consentimientoAceptado.version}
            </p>
            <p className="text-sm text-[#1F2937]/85 dark:text-[#CBEAE7] leading-relaxed">
              Puedes <strong className="dark:text-[#FFF7EE]">consultar y corregir</strong> cualquier ficha desde tu panel familiar, <strong className="dark:text-[#FFF7EE]">eliminar una ficha individual</strong> dentro de la pestaña &ldquo;Pulsera&rdquo;, o <strong className="dark:text-[#FFF7EE]">borrar tu cuenta completa</strong> con el botón de abajo.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-[#DDF3F1] dark:border-[#DDF3F1]/20">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="min-h-[48px] px-4 rounded-full text-sm font-bold text-[#A3222D] bg-[#FDE4E6] hover:bg-[#B42331] hover:text-white inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              Eliminar mi cuenta y todos mis datos
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-[#A3222D] dark:text-[#FFB3B9]">
                ¿Seguro? Esta acción borra tus fichas:
              </span>
              <Button
                variant="danger"
                onClick={async () => {
                  await deleteAccountAndData();
                  onAccountDeleted();
                }}
              >
                Sí, borrar todo
              </Button>
              <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
                Cancelar
              </Button>
            </div>
          )}
        </div>
      </section>
    </main>
  );
};
