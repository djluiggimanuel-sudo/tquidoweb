import React from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

interface ToastProps {
  type: 'success' | 'error';
  message: string;
  onClose?: () => void;
  className?: string;
}

export const Toast: React.FC<ToastProps> = ({
  type,
  message,
  onClose,
  className = '',
}) => {
  const isSuccess = type === 'success';
  return (
    <div
      role={isSuccess ? 'status' : 'alert'}
      aria-live="polite"
      className={`fixed bottom-24 md:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 sm:max-w-sm rounded-[var(--tq-radio)] px-4 py-3.5 shadow-[var(--tq-sombra)] flex items-center gap-3 ${
        isSuccess ? 'tq-toast-success' : 'tq-toast-error'
      } ${className}`}
    >
      {isSuccess ? (
        <CheckCircle2 className="w-5 h-5 shrink-0" strokeWidth={2} aria-hidden="true" />
      ) : (
        <AlertCircle className="w-5 h-5 shrink-0" strokeWidth={2} aria-hidden="true" />
      )}
      <p className="text-sm sm:text-base font-bold flex-1">{message}</p>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar aviso"
          className="min-h-[48px] min-w-[48px] rounded-full flex items-center justify-center hover:bg-black/5 cursor-pointer"
        >
          <X className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
