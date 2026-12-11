import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'full' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="rounded-[var(--tq-radio)] bg-[#DCF5E8] px-4 py-3 text-sm font-bold text-[#14633F]">
          TQUiDO ya está instalada en tu dispositivo en modo aplicación.
        </div>
      );
    }
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowIOSGuide(true);
  };

  if (!isInstallable && !isIOS && variant === 'compact') {
    return null;
  }

  return (
    <>
      {variant === 'compact' && (
        <button
          type="button"
          onClick={handleClick}
          className="min-h-[48px] px-4 rounded-full border-2 border-[var(--tq-profundo)] text-[var(--tq-profundo)] dark:border-[#DDF3F1] dark:text-[#FFF7EE] text-sm font-bold inline-flex items-center gap-2 hover:bg-[var(--tq-brisa)]/50 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>Instalar app</span>
        </button>
      )}

      {variant === 'full' && (
        <button
          type="button"
          onClick={handleClick}
          className="w-full min-h-[48px] px-5 rounded-full border-2 border-[var(--tq-profundo)] text-[var(--tq-profundo)] dark:border-[#DDF3F1] dark:text-[#FFF7EE] text-base font-bold inline-flex items-center justify-center gap-2 hover:bg-[var(--tq-brisa)]/50 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Smartphone className="w-5 h-5 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>{isIOS ? 'Instalar en iPhone / iPad' : 'Instalar app en tu celular'}</span>
        </button>
      )}

      {variant === 'card' && (
        <div className="rounded-[var(--tq-radio-lg)] bg-[var(--tq-surface-brisa)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-bold text-[var(--tq-text)] text-base">
              Lleva TQUiDO en tu pantalla de inicio
            </p>
            <p className="text-sm text-[var(--tq-text-soft)]">
              Ábrela más rápido como aplicación instalada en tu celular o computador.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClick}
            className="min-h-[48px] px-6 rounded-full bg-[var(--tq-profundo)] hover:bg-[var(--tq-profundo-hover)] text-white dark:bg-[#DDF3F1] dark:text-[#073C3A] dark:hover:bg-white font-bold text-base inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
            <span>{isInstallable ? 'Instalar ahora' : 'Cómo instalar'}</span>
          </button>
        </div>
      )}

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-instalar-pwa"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#042423]/70 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-[var(--tq-radio-lg)] bg-white dark:bg-[#0B524F] p-6 shadow-[var(--tq-sombra)] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <h2 id="titulo-instalar-pwa" className="text-xl font-extrabold text-[var(--tq-text)]">
                  Instalar TQUiDO en tu pantalla
                </h2>
                <p className="text-sm text-[var(--tq-text-soft)]">
                  Así tendrás acceso directo en un toque desde tu celular:
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Cerrar instrucciones"
                className="min-h-[48px] min-w-[48px] rounded-full flex items-center justify-center text-[var(--tq-text)] hover:bg-[var(--tq-surface-brisa)] cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-base text-[var(--tq-text)] list-decimal pl-5">
                <li>
                  Toca el botón <strong>Compartir</strong>{' '}
                  <Share className="inline w-4 h-4 text-[var(--tq-accent-text)]" strokeWidth={2} aria-hidden="true" /> en la barra inferior de Safari.
                </li>
                <li>
                  Desliza hacia abajo y elige <strong>Agregar a inicio</strong>.
                </li>
                <li>
                  Confirma tocando <strong>Agregar</strong> en la esquina superior derecha.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-base text-[var(--tq-text)] list-decimal pl-5">
                <li>
                  Abre el menú de tu navegador (los tres puntos o el ícono de instalar en la barra de direcciones).
                </li>
                <li>
                  Elige <strong>Instalar aplicación</strong> o <strong>Agregar a pantalla principal</strong>.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[48px] rounded-full bg-[var(--tq-profundo)] hover:bg-[var(--tq-profundo-hover)] text-white dark:bg-[#DDF3F1] dark:text-[#073C3A] dark:hover:bg-white font-bold text-base cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};
