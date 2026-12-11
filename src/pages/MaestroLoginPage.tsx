import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { TquidoLogo } from '../components/ui/TquidoLogo';
import { useTheme } from '../hooks/useTheme';
import {
  claimInitialMaestroPassword,
  getMaestroOverview,
  getMaestroStatus,
  loginMaestro,
  MaestroStatusResponse,
} from '../services/maestroService';
import type { User } from '../types/domain';

interface MaestroLoginPageProps {
  currentUser: User | null;
  onSuccess: (user: User) => void;
  onBackHome: () => void;
}

export const MaestroLoginPage: React.FC<MaestroLoginPageProps> = ({
  currentUser,
  onSuccess,
  onBackHome,
}) => {
  const { isDark } = useTheme();
  const [status, setStatus] = useState<MaestroStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  const [email, setEmail] = useState('maestro@pulseraqr.co');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [backendTestMsg, setBackendTestMsg] = useState('');

  useEffect(() => {
    getMaestroStatus()
      .then((res) => {
        setStatus(res);
        setEmail(res.maestroEmail);
      })
      .catch(() => setError('No pudimos consultar el estado del portal maestro.'))
      .finally(() => setLoadingStatus(false));
  }, []);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('La clave inicial debe tener mínimo 8 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Las dos contraseñas no coinciden.');
      return;
    }
    setSubmitting(true);
    try {
      const user = await claimInitialMaestroPassword(password);
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos guardar la clave.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await loginMaestro(email, password);
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos validar las credenciales.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyBackendBlock = async () => {
    setBackendTestMsg('');
    try {
      await getMaestroOverview();
    } catch (err) {
      setBackendTestMsg(
        err instanceof Error
          ? `Respuesta real del servidor: "${err.message}"`
          : 'Acceso rechazado por el servidor.'
      );
    }
  };

  return (
    <main className="max-w-xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-6">
      <div>
        <Button variant="secondary" onClick={onBackHome}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Volver al inicio
        </Button>
      </div>

      <div className="flex justify-center">
        <TquidoLogo
          color={isDark ? '#FFFFFF' : '#0E9F9A'}
          ring={isDark ? '#FFFFFF' : '#0E9F9A'}
          width={175}
        />
      </div>

      {/* Si hay sesión de familia activa, mostrar aviso de rol exclusivo */}
      {currentUser && currentUser.rol === 'familia' && (
        <section className="rounded-[24px] bg-[#FDE4E6] dark:bg-[#4E161D] border border-transparent dark:border-[#FFB3B9]/30 p-6 space-y-3">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-6 h-6 text-[#A3222D] dark:text-[#FFB3B9] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                Sesión actual: {currentUser.nombre} (Rol familia)
              </p>
              <p className="text-sm text-[#1F2937]/85 dark:text-[#FFF7EE]/90">
                Tu cuenta familiar no tiene permisos de Administrador Maestro. El servidor bloquea cualquier petición a las rutas administrativas.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" onClick={handleVerifyBackendBlock}>
              Probar protección del servidor
            </Button>
            {backendTestMsg && (
              <p className="text-xs sm:text-sm font-bold text-[#A3222D] dark:text-[#FFB3B9]">{backendTestMsg}</p>
            )}
          </div>
        </section>
      )}

      <section className="tq-card p-6 sm:p-9 space-y-6">
        <header className="space-y-2">
          <div className="w-12 h-12 rounded-[16px] bg-[#DDF3F1] dark:bg-[#116A67] text-[#0B6E6B] dark:text-[#DDF3F1] flex items-center justify-center">
            <Lock className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
            {status?.needsInitialClaim
              ? 'Configura tu clave de Administrador Maestro'
              : 'Portal de Administrador Maestro'}
          </h1>
          <p className="text-base text-[#6B7280] dark:text-[#CBEAE7]">
            {status?.needsInitialClaim
              ? 'Como aún no hay clave configurada en el servidor, define la contraseña inicial del dueño de TQUiDO (se guarda cifrada en el backend).'
              : 'Acceso exclusivo para el dueño de TQUiDO. La autorización se verifica directamente en el servidor.'}
          </p>
        </header>

        {loadingStatus ? (
          <p className="text-base text-[#6B7280] dark:text-[#CBEAE7] py-4">Verificando estado del servidor...</p>
        ) : status?.needsInitialClaim ? (
          <form onSubmit={handleClaim} className="space-y-4">
            <div className="rounded-[16px] bg-[#DDF3F1]/70 dark:bg-[#116A67] p-4 text-sm text-[#1F2937] dark:text-[#FFF7EE]">
              Cuenta maestro: <strong className="font-mono">{status.maestroEmail}</strong>
            </div>

            <div>
              <label htmlFor="claim-pass" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                Elige tu contraseña maestra (mínimo 8 caracteres)
              </label>
              <div className="relative">
                <input
                  id="claim-pass"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  className="tq-input pr-14"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((p) => !p)}
                  aria-label="Mostrar u ocultar contraseña"
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[48px] min-w-[48px] rounded-full flex items-center justify-center text-[#6B7280] dark:text-[#CBEAE7] hover:text-[#1F2937] dark:hover:text-[#FFF7EE] cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="claim-confirm" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                Repite la contraseña maestra
              </label>
              <input
                id="claim-confirm"
                type={showPass ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirma tu contraseña"
                className="tq-input"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[16px] bg-[#FDE4E6] px-4 py-3 text-sm font-bold text-[#A3222D]"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" variant="primary" size="lg" fullWidth disabled={submitting}>
              <KeyRound className="w-5 h-5" aria-hidden="true" />
              {submitting ? 'Guardando clave...' : 'Guardar clave y entrar al Panel Maestro'}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="m-email" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                Correo del maestro
              </label>
              <input
                id="m-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="tq-input"
              />
            </div>

            <div>
              <label htmlFor="m-pass" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                Contraseña maestra
              </label>
              <div className="relative">
                <input
                  id="m-pass"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingresa tu contraseña de administrador"
                  className="tq-input pr-14"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((p) => !p)}
                  aria-label="Mostrar u ocultar contraseña"
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[48px] min-w-[48px] rounded-full flex items-center justify-center text-[#6B7280] dark:text-[#CBEAE7] hover:text-[#1F2937] dark:hover:text-[#FFF7EE] cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-[16px] bg-[#FDE4E6] px-4 py-3 text-sm font-bold text-[#A3222D]"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" variant="primary" size="lg" fullWidth disabled={submitting}>
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              {submitting ? 'Verificando en el servidor...' : 'Entrar al Panel Maestro'}
            </Button>
          </form>
        )}
      </section>
    </main>
  );
};
