import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { TquidoLogo } from '../components/ui/TquidoLogo';
import { useTheme } from '../hooks/useTheme';
import {
  loginWithEmail,
  registerFamilyAccount,
} from '../services/authService';
import { User } from '../types/domain';

interface AuthPageProps {
  initialMode?: 'login' | 'register';
  pendingActivationCode?: string | null;
  onSuccess: (user: User) => void;
  onBackHome: () => void;
  onOpenPrivacy: () => void;
  onOpenMaestroLogin: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  initialMode = 'login',
  pendingActivationCode,
  onSuccess,
  onBackHome,
  onOpenPrivacy,
  onOpenMaestroLogin,
}) => {
  const { isDark } = useTheme();
  const [mode, setMode] = useState<'login' | 'register' | 'recover'>(initialMode);
  const [showPassword, setShowPassword] = useState(false);

  // Campos de inicio de sesión
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Campos de registro
  const [nombre, setNombre] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [regPassword, setRegPassword] = useState('');
  // Casilla de autorización expresa NO premarcada (Ley 1581 de 2012)
  const [consentAccepted, setConsentAccepted] = useState(false);

  // Recuperar contraseña
  const [recoverEmail, setRecoverEmail] = useState('');
  const [recoverSent, setRecoverSent] = useState(false);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await loginWithEmail(loginEmail, loginPassword);
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos iniciar sesión.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await registerFamilyAccount({
        nombre,
        correo: regEmail,
        telefono,
        password: regPassword,
        consentAccepted,
      });
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos crear la cuenta.');
    } finally {
      setLoading(false);
    }
  };

  const handleRecoverSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!recoverEmail.trim().includes('@')) {
      setError('Escribe un correo electrónico válido para enviar las instrucciones.');
      return;
    }
    setRecoverSent(true);
  };

  return (
    <main className="max-w-xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Button variant="secondary" onClick={onBackHome}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Volver al inicio
        </Button>
      </div>

      <div className="flex justify-center pt-1">
        <TquidoLogo
          color={isDark ? '#FFFFFF' : '#0E9F9A'}
          ring={isDark ? '#FFFFFF' : '#0E9F9A'}
          width={180}
        />
      </div>

      {pendingActivationCode && (
        <div className="rounded-[20px] bg-[#DDF3F1] dark:bg-[#116A67] p-4 sm:p-5 text-sm sm:text-base text-[#1F2937] dark:text-[#FFF7EE]">
          <p className="font-extrabold text-[#0B6E6B] dark:text-[#7CE3DD]">
            Paso previo para activar tu pulsera
          </p>
          <p className="mt-0.5 text-[#1F2937] dark:text-[#FFF7EE]">
            Ingresa o crea tu cuenta familiar para activar el código{' '}
            <span className="font-mono font-bold">{pendingActivationCode}</span>.
          </p>
        </div>
      )}

      <section className="tq-card p-6 sm:p-9 space-y-6">
        <header className="space-y-1.5 text-center sm:text-left">
          <h1 className="text-2xl sm:text-[30px] font-extrabold text-[#1F2937] dark:text-[#FFF7EE] leading-tight">
            {mode === 'login'
              ? 'Ingresa a tu cuenta familiar'
              : mode === 'register'
                ? 'Crea tu cuenta familiar'
                : 'Recupera tu contraseña'}
          </h1>
          <p className="text-base text-[#6B7280] dark:text-[#CBEAE7]">
            {mode === 'login'
              ? 'Administra las pulseras de tu familia, revisa escaneos y ajusta la privacidad.'
              : mode === 'register'
                ? 'En menos de un minuto tendrás tu espacio para cuidar a quien más quieres.'
                : 'Escribe tu correo y te enviaremos un enlace seguro para cambiar tu contraseña.'}
          </p>
        </header>

        {mode !== 'recover' && (
          <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-full bg-[#DDF3F1] dark:bg-[#094644]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`min-h-[48px] rounded-full text-sm sm:text-base font-bold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white dark:bg-[#0B524F] text-[#0B6E6B] dark:text-[#FFF7EE] shadow-sm'
                  : 'text-[#1F2937] dark:text-[#CBEAE7] hover:text-[#0B6E6B] dark:hover:text-[#FFF7EE]'
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`min-h-[48px] rounded-full text-sm sm:text-base font-bold transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-white dark:bg-[#0B524F] text-[#0B6E6B] dark:text-[#FFF7EE] shadow-sm'
                  : 'text-[#1F2937] dark:text-[#CBEAE7] hover:text-[#0B6E6B] dark:hover:text-[#FFF7EE]'
              }`}
            >
              Crear cuenta
            </button>
          </div>
        )}

        {mode === 'login' && (
          <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="login-email" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                Correo electrónico
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="tu@correo.com"
                className={`tq-input ${error ? 'tq-input-error' : ''}`}
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label htmlFor="login-pass" className="block text-sm sm:text-base font-bold text-[#1F2937] dark:text-[#FFF7EE]">
                  Contraseña
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMode('recover');
                    setError('');
                    setRecoverSent(false);
                  }}
                  className="min-h-[48px] px-2 inline-flex items-center text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD] hover:underline cursor-pointer"
                >
                  Olvidé mi contraseña
                </button>
              </div>
              <div className="relative">
                <input
                  id="login-pass"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className={`tq-input pr-14 ${error ? 'tq-input-error' : ''}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[48px] min-w-[48px] rounded-full flex items-center justify-center text-[#6B7280] dark:text-[#CBEAE7] hover:text-[#1F2937] dark:hover:text-[#FFF7EE] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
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

            <Button type="submit" variant="primary" size="lg" fullWidth disabled={loading}>
              {loading ? 'Ingresando...' : 'Ingresar a mi panel'}
            </Button>
          </form>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="reg-name" className="block text-sm sm:text-base font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                Tu nombre completo
              </label>
              <input
                id="reg-name"
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. María Fernanda López"
                className="tq-input"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-email" className="block text-sm sm:text-base font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                  Correo electrónico
                </label>
                <input
                  id="reg-email"
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="maria@correo.com"
                  className="tq-input"
                />
              </div>

              <div>
                <label htmlFor="reg-phone" className="block text-sm sm:text-base font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                  Celular / WhatsApp
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="300 123 4567"
                  className="tq-input tabular-nums"
                />
              </div>
            </div>

            <div>
              <label htmlFor="reg-pass" className="block text-sm sm:text-base font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                Crea una contraseña
              </label>
              <div className="relative">
                <input
                  id="reg-pass"
                  type={showPassword ? 'text' : 'password'}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="tq-input pr-14"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[48px] min-w-[48px] rounded-full flex items-center justify-center text-[#6B7280] dark:text-[#CBEAE7] hover:text-[#1F2937] dark:hover:text-[#FFF7EE] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            {/* Casilla obligatoria NO premarcada - Ley 1581 de 2012 */}
            <div className="rounded-[16px] bg-[#DDF3F1]/70 dark:bg-[#116A67] p-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-1 w-5 h-5 rounded accent-[#0B6E6B] dark:accent-[#FF7A59] shrink-0 cursor-pointer"
                />
                <span className="text-sm text-[#1F2937] dark:text-[#FFF7EE] leading-relaxed">
                  Autorizo de forma expresa el tratamiento de mis datos personales y datos sensibles (Ley 1581 de 2012). Si registro a un menor de edad o persona bajo cuidado, confirmo que actúo como su representante legal.{' '}
                  <button
                    type="button"
                    onClick={onOpenPrivacy}
                    className="font-bold text-[#0B6E6B] dark:text-[#7CE3DD] underline underline-offset-2 cursor-pointer"
                  >
                    Leer política de datos
                  </button>
                </span>
              </label>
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

            <Button type="submit" variant="primary" size="lg" fullWidth disabled={loading}>
              {loading ? 'Creando cuenta...' : 'Crear cuenta y continuar'}
            </Button>
          </form>
        )}

        {mode === 'recover' && (
          <div className="space-y-4">
            {recoverSent ? (
              <div className="rounded-[16px] bg-[#DCF5E8] p-5 space-y-3">
                <div className="flex items-center gap-2.5 text-[#14633F]">
                  <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
                  <p className="font-extrabold text-lg">Instrucciones enviadas</p>
                </div>
                <p className="text-base text-[#1F2937]">
                  Si existe una cuenta asociada a <strong>{recoverEmail}</strong>, recibirás un correo con el enlace para cambiar tu contraseña.
                </p>
                <Button variant="primary" onClick={() => setMode('login')}>
                  Volver a iniciar sesión
                </Button>
              </div>
            ) : (
              <form onSubmit={handleRecoverSubmit} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="rec-email" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                    Correo de tu cuenta
                  </label>
                  <input
                    id="rec-email"
                    type="email"
                    value={recoverEmail}
                    onChange={(e) => setRecoverEmail(e.target.value)}
                    placeholder="tu@correo.com"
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
                <div className="flex flex-col sm:flex-row gap-3">
                  <Button type="submit" variant="primary" size="lg" fullWidth>
                    <KeyRound className="w-5 h-5" aria-hidden="true" />
                    Enviar enlace
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    onClick={() => setMode('login')}
                  >
                    Cancelar
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Acceso al Portal Administrador Maestro */}
        <div className="pt-4 border-t border-[#DDF3F1] dark:border-[#DDF3F1]/20 flex justify-center">
          <button
            type="button"
            onClick={onOpenMaestroLogin}
            className="text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD] hover:underline cursor-pointer min-h-[48px] px-3"
          >
            ¿Eres Administrador Maestro? Ir al portal maestro
          </button>
        </div>
      </section>
    </main>
  );
};
