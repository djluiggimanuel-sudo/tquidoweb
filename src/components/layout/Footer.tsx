import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
import { TquidoLogo } from '../ui/TquidoLogo';

interface FooterProps {
  onNavigateHome: (sectionId?: string) => void;
  onNavigatePrivacy: () => void;
  onNavigateTerms: () => void;
  onOpenMaestro: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  onNavigateHome,
  onNavigatePrivacy,
  onNavigateTerms,
  onOpenMaestro,
}) => {
  const { isDark, toggleTheme } = useTheme();

  return (
    <footer className="bg-white dark:bg-[#062F2D] border-t border-[#1F2937]/10 dark:border-[#DDF3F1]/15 mt-16 transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-4">
            <TquidoLogo
              width={150}
              color={isDark ? '#FFFFFF' : '#0E9F9A'}
              ring={isDark ? '#FFFFFF' : '#0E9F9A'}
              accent="#FF7A59"
            />
            <div className="space-y-1">
              <p className="text-base font-bold text-[#1F2937] dark:text-[#FFF7EE]">
                Te cuido, aunque no esté contigo.
              </p>
              <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7] max-w-xs leading-relaxed">
                Pulseras QR de cuidado familiar en Colombia.
              </p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Cambiar a tema claro crema' : 'Cambiar a tema turquesa oscuro'}
              className="min-h-[48px] px-4 rounded-full border border-[#0B6E6B]/25 dark:border-[#DDF3F1]/30 bg-[#FFF7EE] dark:bg-[#0B524F] text-sm font-bold text-[#0B6E6B] dark:text-[#FFF7EE] inline-flex items-center gap-2 hover:bg-[#DDF3F1] dark:hover:bg-[#116A67] transition-colors cursor-pointer"
            >
              {isDark ? (
                <>
                  <Sun className="w-4 h-4 text-[#FFC857]" aria-hidden="true" />
                  <span>Tema claro crema</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4" aria-hidden="true" />
                  <span>Tema turquesa oscuro</span>
                </>
              )}
            </button>
          </div>

          <div className="space-y-2">
            <p className="text-base font-extrabold text-[#0B6E6B] dark:text-[#7CE3DD]">Explora</p>
            <ul className="space-y-1 text-base text-[#1F2937] dark:text-[#FFF7EE]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateHome('como-funciona')}
                  className="min-h-[48px] inline-flex items-center hover:text-[#0B6E6B] dark:hover:text-[#7CE3DD] hover:underline underline-offset-4 cursor-pointer"
                >
                  Cómo funciona
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateHome('para-quien')}
                  className="min-h-[48px] inline-flex items-center hover:text-[#0B6E6B] dark:hover:text-[#7CE3DD] hover:underline underline-offset-4 cursor-pointer"
                >
                  Para quién
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateHome('preguntas')}
                  className="min-h-[48px] inline-flex items-center hover:text-[#0B6E6B] dark:hover:text-[#7CE3DD] hover:underline underline-offset-4 cursor-pointer"
                >
                  Preguntas frecuentes
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateHome('colores-pulsera')}
                  className="min-h-[48px] inline-flex items-center hover:text-[#0B6E6B] dark:hover:text-[#7CE3DD] hover:underline underline-offset-4 cursor-pointer"
                >
                  Colores disponibles
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <p className="text-base font-extrabold text-[#0B6E6B] dark:text-[#7CE3DD]">
              Ayuda y legal
            </p>
            <ul className="space-y-1 text-base text-[#1F2937] dark:text-[#FFF7EE]">
              <li>
                <button
                  type="button"
                  onClick={onNavigatePrivacy}
                  className="min-h-[48px] inline-flex items-center hover:text-[#0B6E6B] dark:hover:text-[#7CE3DD] hover:underline underline-offset-4 cursor-pointer text-left"
                >
                  Privacidad
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onNavigateTerms}
                  className="min-h-[48px] inline-flex items-center hover:text-[#0B6E6B] dark:hover:text-[#7CE3DD] hover:underline underline-offset-4 cursor-pointer text-left"
                >
                  Términos
                </button>
              </li>
              <li>
                <a
                  href="https://wa.me/573000000000?text=Hola%20TQUiDO%2C%20necesito%20ayuda%20con%20una%20pulsera"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[48px] inline-flex items-center hover:text-[#0B6E6B] dark:hover:text-[#7CE3DD] hover:underline underline-offset-4"
                >
                  Contacto por WhatsApp
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenMaestro}
                  className="min-h-[48px] inline-flex items-center text-[#0B6E6B] dark:text-[#FFC857] font-bold hover:underline underline-offset-4 cursor-pointer text-left"
                >
                  Portal Administrador Maestro
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#1F2937]/10 dark:border-[#DDF3F1]/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-[#6B7280] dark:text-[#CBEAE7]">
          <p>
            TQUiDO es informativo: no es un dispositivo médico ni un rastreador GPS. La ubicación solo se comparte si quien escanea lo autoriza.
          </p>
          <p className="whitespace-nowrap shrink-0 font-semibold">© 2026 TQUiDO · #tquido</p>
        </div>
      </div>
    </footer>
  );
};
