import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'coral' | 'danger' | 'whatsapp' | 'outline';
export type ButtonSize = 'md' | 'lg' | 'xl';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--tq-profundo)] text-white font-bold hover:bg-[var(--tq-profundo-hover)] dark:bg-[#DDF3F1] dark:text-[#073C3A] dark:hover:bg-white active:scale-[0.99] shadow-sm',
  secondary:
    'bg-white text-[var(--tq-profundo)] font-bold border-2 border-[var(--tq-profundo)] hover:bg-[var(--tq-brisa)]/50 dark:bg-transparent dark:text-[#FFF7EE] dark:border-[#DDF3F1] dark:hover:bg-white/10 active:scale-[0.99]',
  outline:
    'bg-white text-[var(--tq-profundo)] font-bold border-2 border-[var(--tq-profundo)] hover:bg-[var(--tq-brisa)]/50 dark:bg-transparent dark:text-[#FFF7EE] dark:border-[#DDF3F1] dark:hover:bg-white/10 active:scale-[0.99]',
  coral:
    'bg-[var(--tq-coral)] text-[var(--tq-tinta)] font-bold hover:brightness-95 active:scale-[0.99] shadow-sm',
  danger:
    'bg-[var(--tq-alerta)] text-white font-bold hover:brightness-90 active:scale-[0.99] shadow-sm',
  whatsapp:
    'bg-[var(--tq-profundo)] text-white font-bold hover:bg-[var(--tq-profundo-hover)] dark:border dark:border-[#DDF3F1]/35 active:scale-[0.99] shadow-sm',
};

const sizeClasses: Record<ButtonSize, string> = {
  md: 'min-h-[48px] px-6 py-2.5 text-base rounded-full',
  lg: 'min-h-[52px] px-6 py-3 text-base font-bold rounded-full',
  xl: 'min-h-[60px] px-7 py-4 text-lg font-bold rounded-full',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  type = 'button',
  children,
  ...props
}) => {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2.5 font-bold whitespace-nowrap shrink-0 transition-all duration-150 cursor-pointer focus-visible:outline-[3px] focus-visible:outline-[var(--tq-turquesa)] dark:focus-visible:outline-[var(--tq-sol)] focus-visible:outline-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${variantClasses[variant]} ${sizeClasses[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};
