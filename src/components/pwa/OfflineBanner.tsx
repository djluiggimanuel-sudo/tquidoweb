import React from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-[#062F2D] text-[#FFF7EE] border-b border-[#DDF3F1]/15"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start sm:items-center gap-2.5 text-sm sm:text-base">
          <WifiOff className="w-5 h-5 text-[var(--tq-coral)] shrink-0 mt-0.5 sm:mt-0" strokeWidth={2} aria-hidden="true" />
          <span>
            <strong>Sin internet por ahora.</strong> Cuando vuelva la conexión, seguimos cuidando tus datos y cambios.
          </span>
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-[48px] px-5 rounded-full bg-white/15 hover:bg-white/25 text-white text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          Reintentar
        </button>
      </div>
    </div>
  );
};
