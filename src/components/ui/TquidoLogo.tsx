import React from 'react';

interface TquidoLogoProps extends React.SVGProps<SVGSVGElement> {
  color?: string;
  accent?: string;
  ring?: string;
  width?: number | string;
}

export function TquidoLogo({
  color = '#0E9F9A',
  accent = '#FF7A59',
  ring,
  width = 240,
  ...props
}: TquidoLogoProps) {
  const r = ring ?? color;
  const t: React.SVGProps<SVGPathElement> = {
    fill: 'none',
    stroke: color,
    strokeWidth: 16,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  };

  return (
    <svg
      viewBox="0 0 520 100"
      width={width}
      role="img"
      aria-label="TQUiDO, te cuido"
      {...props}
    >
      <path {...t} d="M8 8H72M40 8V92" />
      <circle cx="144" cy="50" r="42" fill="none" stroke={r} strokeWidth="16" />
      <path
        fill={accent}
        transform="translate(144 52.85) scale(.95)"
        d="M0 13C-24 -3 -14 -23 0 -8C14 -23 24 -3 0 13Z"
      />
      <rect x="163.7" y="69.7" width="26" height="26" rx="7" fill={accent} />
      <path {...t} d="M216 8V62A30 30 0 0 0 276 62V8" />
      <path {...t} d="M306 40V92" />
      <circle cx="306" cy="12" r="11" fill={accent} />
      <path {...t} d="M336 8V92M336 8H356A42 42 0 0 1 356 92H336" />
      <circle cx="470" cy="50" r="42" fill="none" stroke={color} strokeWidth="16" />
    </svg>
  );
}

interface TquidoSymbolProps extends React.SVGProps<SVGSVGElement> {
  ring?: string;
  accent?: string;
  size?: number | string;
}

export function TquidoSymbol({
  ring = '#0E9F9A',
  accent = '#FF7A59',
  size = 96,
  ...props
}: TquidoSymbolProps) {
  return (
    <svg
      viewBox="94 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label="TQUiDO"
      {...props}
    >
      <circle cx="144" cy="50" r="42" fill="none" stroke={ring} strokeWidth="16" />
      <path
        fill={accent}
        transform="translate(144 52.85) scale(.95)"
        d="M0 13C-24 -3 -14 -23 0 -8C14 -23 24 -3 0 13Z"
      />
      <rect x="163.7" y="69.7" width="26" height="26" rx="7" fill={accent} />
    </svg>
  );
}
