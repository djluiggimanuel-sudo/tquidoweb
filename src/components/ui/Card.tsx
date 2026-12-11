import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  tone?: 'white' | 'brisa' | 'crema';
}

const toneClasses: Record<NonNullable<CardProps['tone']>, string> = {
  white: 'bg-white dark:bg-[#0B524F] dark:text-[#FFF7EE]',
  brisa: 'bg-[var(--tq-brisa)] dark:bg-[#116A67] dark:text-[#FFF7EE]',
  crema: 'bg-[var(--tq-crema)] dark:bg-[#094644] dark:text-[#FFF7EE]',
};

export const Card: React.FC<CardProps> = ({
  interactive = false,
  tone = 'white',
  className = '',
  children,
  ...props
}) => {
  return (
    <div
      className={`rounded-[var(--tq-radio-lg)] p-5 sm:p-6 shadow-[var(--tq-sombra)] transition-all duration-200 ${
        toneClasses[tone]
      } ${interactive ? 'hover:-translate-y-0.5 hover:shadow-lg' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};
