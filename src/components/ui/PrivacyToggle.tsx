import React from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface PrivacyToggleProps {
  label: string;
  description?: string;
  isPublic: boolean;
  onChange: (nextPublic: boolean) => void;
  recommendedPrivate?: boolean;
}

export const PrivacyToggle: React.FC<PrivacyToggleProps> = ({
  label,
  description,
  isPublic,
  onChange,
  recommendedPrivate = false,
}) => {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5 px-4 rounded-[var(--tq-radio)] bg-[var(--tq-brisa)]/65 dark:bg-[#094644]">
      <div className="min-w-0 flex-1">
        <p className="text-sm sm:text-base font-bold text-[var(--tq-tinta)] dark:text-[#FFF7EE]">
          {label}
        </p>
        {description && (
          <p className="text-sm text-[var(--tq-suave)] dark:text-[#CBEAE7] mt-0.5 truncate">
            {description}
          </p>
        )}
        {recommendedPrivate && (
          <p className="text-sm font-bold text-[var(--tq-profundo)] dark:text-[#7CE3DD] mt-0.5">
            Recomendado mantenerlo privado
          </p>
        )}
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={isPublic}
        aria-label={`${label}: ${isPublic ? 'Público' : 'Privado'}`}
        onClick={() => onChange(!isPublic)}
        className={`min-h-[48px] px-4 rounded-full font-bold text-sm inline-flex items-center gap-2 shrink-0 whitespace-nowrap transition-colors duration-150 cursor-pointer ${
          isPublic
            ? 'bg-[var(--tq-profundo)] text-white hover:bg-[var(--tq-profundo-hover)] dark:bg-[#DDF3F1] dark:text-[#073C3A] dark:hover:bg-white'
            : 'bg-white text-[var(--tq-tinta)] border-2 border-[#D1D5DB] hover:border-[var(--tq-profundo)] dark:bg-[#073C3A] dark:text-[#FFF7EE] dark:border-[#DDF3F1]/35'
        }`}
      >
        {isPublic ? (
          <>
            <Eye className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>Público</span>
          </>
        ) : (
          <>
            <EyeOff className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>Privado</span>
          </>
        )}
      </button>
    </div>
  );
};
