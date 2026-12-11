import React from 'react';
import { AvatarPreset } from '../../types/domain';

interface PersonAvatarProps {
  nombre?: string;
  fotoUrl?: string;
  preset?: AvatarPreset;
  size?: 'md' | 'lg' | 'xl';
  modoPerdido?: boolean;
}

const sizeMap = {
  md: 'w-14 h-14',
  lg: 'w-20 h-20',
  xl: 'w-28 h-28',
};

const presetColors: Record<AvatarPreset, { bg: string; shirt: string; skin: string; hair: string }> = {
  abuelo: { bg: '#FF7A59', shirt: '#0B6E6B', skin: '#F3C6A5', hair: '#F3F4F6' },
  abuela: { bg: '#FF7A59', shirt: '#0E9F9A', skin: '#ECC09F', hair: '#E5E7EB' },
  nina: { bg: '#FF7A59', shirt: '#0B6E6B', skin: '#F5CBAE', hair: '#4B3621' },
  nino: { bg: '#FF7A59', shirt: '#0E9F9A', skin: '#E9B996', hair: '#3B2F2F' },
  deportista: { bg: '#FF7A59', shirt: '#1F2937', skin: '#EAC09D', hair: '#1F2937' },
  motociclista: { bg: '#FF7A59', shirt: '#1F2937', skin: '#ECC09F', hair: '#0B6E6B' },
  perro: { bg: '#FF7A59', shirt: '#0B6E6B', skin: '#F4C27A', hair: '#B8743B' },
  gato: { bg: '#FF7A59', shirt: '#0E9F9A', skin: '#FFF7EE', hair: '#374151' },
  mascota: { bg: '#FF7A59', shirt: '#0B6E6B', skin: '#FFF7EE', hair: '#0E9F9A' },
  general: { bg: '#FF7A59', shirt: '#0B6E6B', skin: '#F3C6A5', hair: '#374151' },
};

export const PersonAvatar: React.FC<PersonAvatarProps> = ({
  nombre = 'Persona protegida',
  fotoUrl,
  preset = 'general',
  size = 'xl',
  modoPerdido = false,
}) => {
  const [imgError, setImgError] = React.useState(false);
  const colors = presetColors[preset] ?? presetColors.general;

  // Manual Sección 4: Círculo con foto o inicial sobre coral; anillo blanco de 3 px y sombra suave
  const ringClass = modoPerdido
    ? 'ring-[3px] ring-[#B42331] border-[3px] border-white shadow-[0_8px_24px_rgba(180,35,49,0.22)]'
    : 'ring-[3px] ring-white border-[3px] border-white shadow-[0_8px_24px_rgba(11,110,107,0.16)]';

  if (fotoUrl && !imgError) {
    return (
      <div
        className={`${sizeMap[size]} rounded-full overflow-hidden shrink-0 bg-[#FF7A59] ${ringClass}`}
      >
        <img
          src={fotoUrl}
          alt={`Foto de ${nombre}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeMap[size]} rounded-full overflow-hidden shrink-0 flex items-center justify-center ${ringClass}`}
      style={{ backgroundColor: colors.bg }}
      role="img"
      aria-label={`Avatar de ${nombre}`}
    >
      <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
        <circle cx="60" cy="60" r="60" fill={colors.bg} />
        {preset === 'perro' ? (
          <>
            {/* Perro amigable con collar turquesa y plaquita TQUiDO */}
            <path d="M26 118 C28 92, 42 84, 60 84 C78 84, 92 92, 94 118 Z" fill={colors.hair} />
            <rect x="42" y="80" width="36" height="10" rx="5" fill="#0B6E6B" />
            <rect x="55" y="88" width="10" height="10" rx="3" fill="#FFFFFF" />
            <ellipse cx="32" cy="54" rx="11" ry="20" transform="rotate(14 32 54)" fill={colors.hair} />
            <ellipse cx="88" cy="54" rx="11" ry="20" transform="rotate(-14 88 54)" fill={colors.hair} />
            <circle cx="60" cy="54" r="24" fill={colors.skin} />
            <ellipse cx="60" cy="63" rx="13" ry="10" fill="#FFF7EE" />
            <ellipse cx="60" cy="58" rx="5.5" ry="4" fill="#1F2937" />
            <circle cx="50" cy="48" r="3" fill="#1F2937" />
            <circle cx="70" cy="48" r="3" fill="#1F2937" />
            <path d="M53 66 Q60 72 67 66" stroke="#1F2937" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          </>
        ) : preset === 'gato' ? (
          <>
            {/* Gato amigable con collar turquesa */}
            <path d="M28 118 C30 92, 43 84, 60 84 C77 84, 90 92, 92 118 Z" fill="#DDF3F1" />
            <rect x="44" y="80" width="32" height="9" rx="4.5" fill="#0B6E6B" />
            <circle cx="60" cy="89" r="4.5" fill="#FFC857" />
            <polygon points="36,48 41,23 55,39" fill={colors.skin} />
            <polygon points="84,48 79,23 65,39" fill={colors.skin} />
            <polygon points="40,44 43,29 52,39" fill="#FFC857" opacity="0.65" />
            <polygon points="80,44 77,29 68,39" fill="#FFC857" opacity="0.65" />
            <circle cx="60" cy="56" r="23" fill={colors.skin} />
            <circle cx="50" cy="53" r="3" fill="#1F2937" />
            <circle cx="70" cy="53" r="3" fill="#1F2937" />
            <polygon points="56,59 64,59 60,63" fill="#FF7A59" />
            <path d="M53 66 Q60 70 67 66" stroke="#1F2937" strokeWidth="2.2" strokeLinecap="round" fill="none" />
            <line x1="34" y1="57" x2="44" y2="59" stroke="#6B7280" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="34" y1="63" x2="44" y2="62" stroke="#6B7280" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="86" y1="57" x2="76" y2="59" stroke="#6B7280" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="86" y1="63" x2="76" y2="62" stroke="#6B7280" strokeWidth="1.8" strokeLinecap="round" />
          </>
        ) : preset === 'mascota' ? (
          <>
            {/* Huella cálida de mascota */}
            <circle cx="60" cy="60" r="36" fill="#FFF7EE" />
            <ellipse cx="60" cy="70" rx="16" ry="13" fill="#0B6E6B" />
            <circle cx="42" cy="49" r="6.5" fill="#0B6E6B" />
            <circle cx="54" cy="40" r="6.5" fill="#0B6E6B" />
            <circle cx="67" cy="40" r="6.5" fill="#0B6E6B" />
            <circle cx="78" cy="49" r="6.5" fill="#0B6E6B" />
            <path
              fill="#FF7A59"
              transform="translate(60 71) scale(.35)"
              d="M0 13C-24 -3 -14 -23 0 -8C14 -23 24 -3 0 13Z"
            />
          </>
        ) : (
          <>
            <path
              d="M22 118 C24 88, 42 78, 60 78 C78 78, 96 88, 98 118 Z"
              fill={colors.shirt}
            />
            <rect x="51" y="66" width="18" height="16" rx="8" fill={colors.skin} />
            {(preset === 'nina' || preset === 'abuela') && (
              <circle cx="60" cy="46" r="26" fill={colors.hair} />
            )}
            <circle cx="60" cy="48" r="22" fill={colors.skin} />
            {preset === 'abuelo' ? (
              <path
                d="M38 45 C38 30, 48 25, 60 25 C72 25, 82 30, 82 45 C77 37, 68 35, 60 35 C52 35, 43 37, 38 45 Z"
                fill={colors.hair}
              />
            ) : preset === 'nina' ? (
              <>
                <path
                  d="M38 46 C38 30, 48 24, 60 24 C72 24, 82 30, 82 46 C74 37, 66 36, 60 36 C54 36, 46 37, 38 46 Z"
                  fill={colors.hair}
                />
                <circle cx="35" cy="44" r="8" fill={colors.hair} />
                <circle cx="85" cy="44" r="8" fill={colors.hair} />
              </>
            ) : preset === 'motociclista' ? (
              <>
                <path
                  d="M34 49 C34 26, 46 20, 60 20 C74 20, 86 26, 86 49 L82 49 C80 37, 71 33, 60 33 C49 33, 40 37, 38 49 Z"
                  fill={colors.hair}
                />
                <rect x="44" y="25" width="32" height="5" rx="2.5" fill="#FFC857" />
              </>
            ) : (
              <path
                d="M38 46 C38 29, 48 24, 60 24 C72 24, 82 29, 82 46 C76 37, 68 34, 60 34 C52 34, 44 37, 38 46 Z"
                fill={colors.hair}
              />
            )}
            <circle cx="51" cy="48" r="2.6" fill="#1F2937" />
            <circle cx="69" cy="48" r="2.6" fill="#1F2937" />
            {preset === 'abuelo' && (
              <g stroke="#1F2937" strokeWidth="1.8" fill="none">
                <circle cx="51" cy="48" r="6" />
                <circle cx="69" cy="48" r="6" />
                <line x1="57" y1="48" x2="63" y2="48" />
              </g>
            )}
            <path
              d="M52 57 Q60 64 68 57"
              stroke="#1F2937"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
            />
            <circle cx="45" cy="54" r="3.2" fill="#FFC857" opacity="0.45" />
            <circle cx="75" cy="54" r="3.2" fill="#FFC857" opacity="0.45" />
          </>
        )}
      </svg>
    </div>
  );
};

export const HeroCareIllustration: React.FC = () => {
  return (
    <div className="relative w-full h-full min-h-[320px] rounded-[24px] bg-white p-5 sm:p-7 shadow-[0_8px_24px_rgba(11,110,107,0.12)] flex flex-col justify-between overflow-hidden">
      <svg
        viewBox="0 0 480 340"
        className="w-full h-auto max-h-[300px]"
        role="img"
        aria-label="Ilustración cálida de una familia usando la pulsera TQUiDO y escaneándola con el celular"
      >
        {/* Fondo brisa y sol amable */}
        <rect x="0" y="0" width="480" height="340" rx="24" fill="#FFF7EE" />
        <circle cx="130" cy="175" r="112" fill="#DDF3F1" />
        <circle cx="348" cy="145" r="95" fill="#FFC857" opacity="0.28" />

        {/* Cuadritos QR decorativos sutiles (radio 6 px) */}
        <rect x="26" y="26" width="22" height="22" rx="6" fill="#0E9F9A" opacity="0.14" />
        <rect x="54" y="26" width="14" height="14" rx="4" fill="#FF7A59" opacity="0.22" />
        <rect x="26" y="54" width="14" height="14" rx="4" fill="#0E9F9A" opacity="0.14" />

        {/* Abuelo con pulsera turquesa */}
        <g transform="translate(52, 78)">
          <path d="M18 190 C22 135, 50 120, 80 120 C110 120, 138 135, 142 190 Z" fill="#0B6E6B" />
          <rect x="68" y="100" width="24" height="26" rx="10" fill="#F3C6A5" />
          <circle cx="80" cy="72" r="34" fill="#F3C6A5" />
          <path d="M46 66 C48 42, 62 34, 80 34 C98 34, 112 42, 114 66 C104 53, 92 50, 80 50 C68 50, 56 53, 46 66 Z" fill="#F3F4F6" />
          <circle cx="67" cy="72" r="8" stroke="#1F2937" strokeWidth="2.2" fill="none" />
          <circle cx="93" cy="72" r="8" stroke="#1F2937" strokeWidth="2.2" fill="none" />
          <line x1="75" y1="72" x2="85" y2="72" stroke="#1F2937" strokeWidth="2.2" />
          <circle cx="67" cy="72" r="3" fill="#1F2937" />
          <circle cx="93" cy="72" r="3" fill="#1F2937" />
          <path d="M68 87 Q80 96 92 87" stroke="#1F2937" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          <path d="M126 145 L164 170" stroke="#F3C6A5" strokeWidth="18" strokeLinecap="round" />
          <rect x="143" y="150" width="16" height="22" rx="6" transform="rotate(34 151 161)" fill="#FF7A59" />
          <rect x="147" y="155" width="8" height="10" rx="2" transform="rotate(34 151 160)" fill="#FFFFFF" />
        </g>

        {/* Niño alegre con pulsera turquesa */}
        <g transform="translate(174, 138)">
          <path d="M12 135 C15 95, 34 85, 56 85 C78 85, 97 95, 100 135 Z" fill="#FF7A59" />
          <circle cx="56" cy="52" r="28" fill="#F5CBAE" />
          <path d="M28 50 C30 28, 42 22, 56 22 C70 22, 82 28, 84 50 C75 38, 66 36, 56 36 C46 36, 37 38, 28 50 Z" fill="#4B3621" />
          <circle cx="46" cy="52" r="2.8" fill="#1F2937" />
          <circle cx="66" cy="52" r="2.8" fill="#1F2937" />
          <path d="M47 64 Q56 71 65 64" stroke="#1F2937" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <path d="M84 102 L114 114" stroke="#F5CBAE" strokeWidth="14" strokeLinecap="round" />
          <rect x="97" y="99" width="13" height="18" rx="5" transform="rotate(22 103 108)" fill="#0E9F9A" />
          <rect x="100" y="103" width="7" height="9" rx="1.5" transform="rotate(22 103 107)" fill="#FFFFFF" />
        </g>

        {/* Celular mostrando ficha pública TQUiDO */}
        <g transform="translate(304, 46)">
          <rect
            x="0"
            y="0"
            width="144"
            height="242"
            rx="24"
            fill="#FFFFFF"
            stroke="#0B6E6B"
            strokeOpacity="0.18"
            strokeWidth="2.5"
          />
          <rect x="49" y="12" width="46" height="5" rx="2.5" fill="#DDF3F1" />
          <circle cx="72" cy="54" r="22" fill="#FF7A59" />
          <circle cx="72" cy="49" r="9" fill="#FFFFFF" />
          <path d="M56 68 C59 58, 85 58, 88 68" fill="#FFFFFF" />
          <rect x="24" y="88" width="96" height="10" rx="5" fill="#1F2937" />
          <rect x="38" y="105" width="68" height="7" rx="3.5" fill="#6B7280" opacity="0.55" />
          <rect x="18" y="124" width="108" height="26" rx="10" fill="#DDF3F1" />
          <rect x="28" y="133" width="88" height="8" rx="4" fill="#0B6E6B" />
          {/* Botón Llamar coral + texto tinta */}
          <rect x="18" y="160" width="108" height="28" rx="14" fill="#FF7A59" />
          <rect x="40" y="171" width="64" height="6" rx="3" fill="#1F2937" />
          {/* Botón WhatsApp profundo + blanco */}
          <rect x="18" y="196" width="108" height="28" rx="14" fill="#0B6E6B" />
          <rect x="36" y="207" width="72" height="6" rx="3" fill="#FFFFFF" />
        </g>

        {/* Símbolo corazón coral */}
        <g transform="translate(260, 52)">
          <circle cx="20" cy="20" r="18" fill="#FFFFFF" stroke="#0E9F9A" strokeWidth="2.5" />
          <path
            d="M20 28 C20 28 11 22 11 16.5 C11 13.8 13.2 12 15.6 12 C17.3 12 18.9 13 20 14.5 C21.1 13 22.7 12 24.4 12 C26.8 12 29 13.8 29 16.5 C29 22 20 28 20 28 Z"
            fill="#FF7A59"
          />
        </g>
      </svg>

      <div className="mt-4 pt-4 border-t border-[#DDF3F1] flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-semibold text-[#6B7280]">Sin apps extra para quien ayuda</span>
        <span className="text-[#0B6E6B] font-bold">Escanea y llama al instante</span>
      </div>
    </div>
  );
};

export const AudienceIllustration: React.FC<{
  kind: 'ninos' | 'abuelos' | 'discapacidad' | 'deportistas' | 'motociclistas' | 'mascotas';
}> = ({ kind }) => {
  const palette = {
    ninos: { bg: '#DDF3F1', accent: '#FF7A59', secondary: '#0B6E6B' },
    abuelos: { bg: '#FFF1CC', accent: '#0B6E6B', secondary: '#FF7A59' },
    discapacidad: { bg: '#DCF5E8', accent: '#0E9F9A', secondary: '#1F2937' },
    deportistas: { bg: '#DDF3F1', accent: '#FF7A59', secondary: '#1F2937' },
    motociclistas: { bg: '#1F2937', accent: '#FF7A59', secondary: '#FFC857' },
    mascotas: { bg: '#FFF1CC', accent: '#FF7A59', secondary: '#0B6E6B' },
  }[kind];

  return (
    <div
      className="w-16 h-16 rounded-[16px] flex items-center justify-center shrink-0"
      style={{ backgroundColor: palette.bg }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" className="w-11 h-11">
        {kind === 'ninos' && (
          <>
            <circle cx="32" cy="24" r="12" fill="#F5CBAE" />
            <path d="M20 23 C21 14, 27 11, 32 11 C37 11, 43 14, 44 23 C39 18, 35 17, 32 17 C29 17, 25 18, 20 23 Z" fill="#4B3621" />
            <path d="M16 54 C18 41, 24 38, 32 38 C40 38, 46 41, 48 54 Z" fill={palette.accent} />
            <circle cx="28" cy="24" r="1.6" fill="#1F2937" />
            <circle cx="36" cy="24" r="1.6" fill="#1F2937" />
            <path d="M28 29 Q32 32 36 29" stroke="#1F2937" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          </>
        )}
        {kind === 'abuelos' && (
          <>
            <circle cx="32" cy="24" r="12" fill="#F3C6A5" />
            <path d="M20 23 C21 14, 27 11, 32 11 C37 11, 43 14, 44 23 C39 18, 35 17, 32 17 C29 17, 25 18, 20 23 Z" fill="#E5E7EB" />
            <path d="M16 54 C18 41, 24 38, 32 38 C40 38, 46 41, 48 54 Z" fill={palette.accent} />
            <circle cx="27.5" cy="24" r="3.2" stroke="#1F2937" strokeWidth="1.4" fill="none" />
            <circle cx="36.5" cy="24" r="3.2" stroke="#1F2937" strokeWidth="1.4" fill="none" />
            <line x1="30.7" y1="24" x2="33.3" y2="24" stroke="#1F2937" strokeWidth="1.4" />
            <path d="M28 30 Q32 33 36 30" stroke="#1F2937" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          </>
        )}
        {kind === 'discapacidad' && (
          <>
            <path
              d="M32 50 C32 50 15 39 15 26 C15 20 19.5 16 24.5 16 C27.8 16 30.6 17.8 32 20.4 C33.4 17.8 36.2 16 39.5 16 C44.5 16 49 20 49 26 C49 39 32 50 32 50 Z"
              fill={palette.accent}
            />
            <circle cx="32" cy="29" r="5" fill="#FFFFFF" />
            <path d="M29 29 L31.2 31.2 L35.5 26.8" stroke={palette.accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </>
        )}
        {kind === 'deportistas' && (
          <>
            <circle cx="20" cy="43" r="8" stroke={palette.secondary} strokeWidth="2.8" fill="none" />
            <circle cx="44" cy="43" r="8" stroke={palette.secondary} strokeWidth="2.8" fill="none" />
            <path d="M20 43 L29 30 L39 30 L44 43 M29 30 L34 43 L20 43" stroke={palette.accent} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <circle cx="38" cy="20" r="4" fill={palette.secondary} />
          </>
        )}
        {kind === 'motociclistas' && (
          <>
            <path
              d="M16 34 C16 21, 24 14, 34 14 C44 14, 50 21, 50 33 C50 40, 45 45, 38 46 L25 46 C19 46, 16 41, 16 34 Z"
              fill={palette.accent}
            />
            <path
              d="M30 24 L48 24 C49 28, 49 32, 47 35 L31 35 C28 35, 27 32, 27 29 C27 26, 28 24, 30 24 Z"
              fill="#FFFFFF"
            />
            <path d="M32 27.5 L42 27.5" stroke="#0B6E6B" strokeWidth="2" strokeLinecap="round" />
            <circle cx="23" cy="34" r="4.5" fill={palette.secondary} />
            <rect x="21" y="32" width="4" height="4" rx="1" fill="#1F2937" />
          </>
        )}
        {kind === 'mascotas' && (
          <>
            <ellipse cx="32" cy="41" rx="11" ry="9" fill={palette.secondary} />
            <circle cx="19" cy="27" r="4.5" fill={palette.secondary} />
            <circle cx="28" cy="20" r="4.5" fill={palette.secondary} />
            <circle cx="37" cy="20" r="4.5" fill={palette.secondary} />
            <circle cx="45" cy="27" r="4.5" fill={palette.secondary} />
            <path
              fill={palette.accent}
              transform="translate(32 42) scale(.24)"
              d="M0 13C-24 -3 -14 -23 0 -8C14 -23 24 -3 0 13Z"
            />
          </>
        )}
      </svg>
    </div>
  );
};

export const EmptyStateIllustration: React.FC = () => (
  <svg viewBox="0 0 120 96" className="w-28 h-24 mx-auto" aria-hidden="true">
    <rect x="10" y="10" width="100" height="76" rx="20" fill="#DDF3F1" />
    <circle cx="60" cy="48" r="24" fill="#FFFFFF" />
    <circle cx="60" cy="48" r="16" fill="none" stroke="#0E9F9A" strokeWidth="6" />
    <path
      fill="#FF7A59"
      transform="translate(60 49) scale(.38)"
      d="M0 13C-24 -3 -14 -23 0 -8C14 -23 24 -3 0 13Z"
    />
    <rect x="68" y="55" width="10" height="10" rx="3" fill="#FF7A59" />
  </svg>
);
