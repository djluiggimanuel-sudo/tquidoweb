import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
import { User } from '../../types/domain';
import { PWAInstallButton } from '../pwa/PWAInstallButton';
import { Button } from '../ui/Button';
import { TquidoLogo } from '../ui/TquidoLogo';

interface NavbarProps {
  currentUser: User | null;
  unreadNotificationsCount?: number;
  onNavigateHome: (sectionId?: string) => void;
  onOpenBuyModal: () => void;
  onOpenLogin: () => void;
  onOpenFamilyPanel: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  unreadNotificationsCount = 0,
  onNavigateHome,
  onOpenBuyModal,
  onOpenLogin,
  onOpenFamilyPanel,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isDark } = useTheme();

  const handleSectionClick = (sectionId?: string) => {
    setMobileOpen(false);
    onNavigateHome(sectionId);
  };

  const logoColors = isDark
    ? { color: '#FFFFFF', ring: '#FFFFFF', accent: '#FF7A59' }
    : { color: '#0E9F9A', ring: '#0E9F9A', accent: '#FF7A59' };

  return (
    <header className="sticky top-0 z-40 bg-[#FFF7EE]/95 dark:bg-[#073C3A]/95 backdrop-blur-md border-b border-[#1F2937]/10 dark:border-[#DDF3F1]/15 transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-18 sm:h-20 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zona 1: Logo oficial TQUiDO */}
        <button
          type="button"
          onClick={() => handleSectionClick()}
          className="inline-flex items-center py-2 pr-3 text-left cursor-pointer shrink-0 rounded-[var(--tq-radio)]"
          aria-label="Ir al inicio de TQUiDO"
        >
          <span className="sm:hidden">
            <TquidoLogo width={120} {...logoColors} />
          </span>
          <span className="hidden sm:inline-flex">
            <TquidoLogo width={150} {...logoColors} />
          </span>
        </button>

        {/* Zona 2: Enlaces concisos en una línea */}
        <nav
          aria-label="Navegación principal"
          className="hidden md:flex items-center gap-6 text-base font-semibold text-[#1F2937] dark:text-[#FFF7EE]"
        >
          <button
            type="button"
            onClick={() => handleSectionClick('como-funciona')}
            className="min-h-[48px] px-1 hover:text-[#0B6E6B] dark:hover:text-[#7CE3DD] hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Cómo funciona
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick('para-quien')}
            className="min-h-[48px] px-1 hover:text-[#0B6E6B] dark:hover:text-[#7CE3DD] hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Para quién
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick('privacidad')}
            className="min-h-[48px] px-1 hover:text-[#0B6E6B] dark:hover:text-[#7CE3DD] hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Privacidad
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick('preguntas')}
            className="min-h-[48px] px-1 hover:text-[#0B6E6B] dark:hover:text-[#7CE3DD] hover:underline underline-offset-4 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Preguntas
          </button>
        </nav>

        {/* Zona 3: Acciones principales */}
        <div className="flex items-center gap-2.5 shrink-0">

          {currentUser ? (
            <>
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenBuyModal();
                }}
                className="hidden sm:inline-flex"
              >
                Comprar
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenFamilyPanel();
                }}
                className="hidden sm:inline-flex"
              >
                Mi panel{unreadNotificationsCount > 0 ? ` (${unreadNotificationsCount})` : ''}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="secondary"
                size="md"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenLogin();
                }}
                className="hidden sm:inline-flex"
              >
                Ingresar
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenBuyModal();
                }}
                className="hidden sm:inline-flex"
              >
                Comprar
              </Button>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-full text-[#0B6E6B] dark:text-[#FFF7EE] hover:bg-white dark:hover:bg-[#0B524F] cursor-pointer"
            aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? (
              <X className="w-6 h-6" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Menu className="w-6 h-6" strokeWidth={2} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Menú móvil desplegable */}
      {mobileOpen && (
        <div className="md:hidden bg-white dark:bg-[#0B524F] border-b border-[#1F2937]/10 dark:border-[#DDF3F1]/15 px-4 py-4 space-y-2 shadow-[var(--tq-sombra)]">
          <button
            type="button"
            onClick={() => handleSectionClick('como-funciona')}
            className="w-full min-h-[48px] text-left px-4 py-2.5 rounded-[var(--tq-radio)] text-base font-bold text-[#1F2937] dark:text-[#FFF7EE] hover:bg-[#DDF3F1]/60 dark:hover:bg-[#116A67] cursor-pointer"
          >
            Cómo funciona
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick('para-quien')}
            className="w-full min-h-[48px] text-left px-4 py-2.5 rounded-[var(--tq-radio)] text-base font-bold text-[#1F2937] dark:text-[#FFF7EE] hover:bg-[#DDF3F1]/60 dark:hover:bg-[#116A67] cursor-pointer"
          >
            Para quién
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick('privacidad')}
            className="w-full min-h-[48px] text-left px-4 py-2.5 rounded-[var(--tq-radio)] text-base font-bold text-[#1F2937] dark:text-[#FFF7EE] hover:bg-[#DDF3F1]/60 dark:hover:bg-[#116A67] cursor-pointer"
          >
            Privacidad
          </button>
          <button
            type="button"
            onClick={() => handleSectionClick('preguntas')}
            className="w-full min-h-[48px] text-left px-4 py-2.5 rounded-[var(--tq-radio)] text-base font-bold text-[#1F2937] dark:text-[#FFF7EE] hover:bg-[#DDF3F1]/60 dark:hover:bg-[#116A67] cursor-pointer"
          >
            Preguntas
          </button>

          <div className="pt-2 space-y-2.5">
            {currentUser ? (
              <Button
                variant="primary"
                fullWidth
                onClick={() => {
                  setMobileOpen(false);
                  onOpenFamilyPanel();
                }}
              >
                Mi panel{unreadNotificationsCount > 0 ? ` (${unreadNotificationsCount})` : ''}
              </Button>
            ) : (
              <Button
                variant="secondary"
                fullWidth
                onClick={() => {
                  setMobileOpen(false);
                  onOpenLogin();
                }}
              >
                Ingresar
              </Button>
            )}
            <Button
              variant={currentUser ? 'secondary' : 'primary'}
              fullWidth
              onClick={() => {
                setMobileOpen(false);
                onOpenBuyModal();
              }}
            >
              Comprar
            </Button>
            <PWAInstallButton variant="full" />
          </div>
        </div>
      )}
    </header>
  );
};
