import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Info, ShieldOff } from 'lucide-react';

export type StatusChipVariant =
  | 'activa'
  | 'modo_perdido'
  | 'perdida'
  | 'sin_activar'
  | 'desactivada'
  | 'aviso';

interface StatusChipProps {
  variant?: StatusChipVariant;
  status?: StatusChipVariant;
  label?: string;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}

const statusConfig: Record<
  Exclude<StatusChipVariant, 'perdida'>,
  {
    bg: string;
    text: string;
    defaultLabel: string;
    Icon: React.FC<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean }>;
  }
> = {
  activa: {
    bg: 'bg-[#DCF5E8]',
    text: 'text-[#14633F]',
    defaultLabel: 'Activa',
    Icon: CheckCircle2,
  },
  modo_perdido: {
    bg: 'bg-[#FDE4E6]',
    text: 'text-[#A3222D]',
    defaultLabel: 'Modo perdido',
    Icon: AlertTriangle,
  },
  sin_activar: {
    bg: 'bg-[#F3F4F6]',
    text: 'text-[#4B5563]',
    defaultLabel: 'Sin activar',
    Icon: Clock,
  },
  desactivada: {
    bg: 'bg-[#E5E7EB]',
    text: 'text-[#374151]',
    defaultLabel: 'Desactivada',
    Icon: ShieldOff,
  },
  aviso: {
    bg: 'bg-[#FFF1CC]',
    text: 'text-[#7A5200]',
    defaultLabel: 'Aviso',
    Icon: Info,
  },
};

export const StatusChip: React.FC<StatusChipProps> = ({
  variant,
  status,
  label,
  icon,
  children,
  className = '',
}) => {
  const raw = variant ?? status ?? 'activa';
  const normalized = raw === 'perdida' ? 'modo_perdido' : raw;
  const config = statusConfig[normalized];
  const DefaultIcon = config.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] sm:text-sm font-bold leading-none whitespace-nowrap ${config.bg} ${config.text} ${className}`}
    >
      {icon ?? <DefaultIcon className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden />}
      <span>{children ?? label ?? config.defaultLabel}</span>
    </span>
  );
};
