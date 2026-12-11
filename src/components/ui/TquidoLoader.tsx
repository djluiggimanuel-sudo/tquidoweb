import React from 'react';
import { useTheme } from '../../hooks/useTheme';
import { TquidoSymbol } from './TquidoLogo';

interface TquidoLoaderProps {
  message?: string;
  compact?: boolean;
}

export const TquidoLoader: React.FC<TquidoLoaderProps> = ({
  message = 'Un momento, te cuidamos los datos...',
  compact = false,
}) => {
  const { isDark } = useTheme();

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${
        compact ? 'py-8' : 'min-h-[50vh] py-12'
      } flex flex-col items-center justify-center gap-5 px-4 bg-[var(--tq-bg)]`}
    >
      <TquidoSymbol
        size={compact ? 56 : 72}
        ring={isDark ? '#FFFFFF' : '#0E9F9A'}
        accent="#FF7A59"
        className="tq-spin-slow"
      />
      <p className="text-base font-bold text-[var(--tq-accent-text)] text-center">{message}</p>
      {!compact && (
        <div className="w-full max-w-sm space-y-2.5" aria-hidden="true">
          <div className="h-4 rounded-full bg-[var(--tq-surface-brisa)] w-3/4 mx-auto" />
          <div className="h-4 rounded-full bg-[var(--tq-surface-brisa)] w-1/2 mx-auto" />
        </div>
      )}
    </div>
  );
};
