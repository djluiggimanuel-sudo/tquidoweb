import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode } from 'lucide-react';

interface AssignedQrPreviewProps {
  codigoPublico: string;
  personName: string;
  sizeClass?: string;
  qrWidth?: number;
}

export const AssignedQrPreview: React.FC<AssignedQrPreviewProps> = ({
  codigoPublico,
  personName,
  sizeClass = 'w-20 h-20',
  qrWidth = 240,
}) => {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    let active = true;
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://tquido.co';
    const publicUrl = `${origin}/p/${encodeURIComponent(codigoPublico)}`;

    QRCode.toDataURL(publicUrl, {
      width: qrWidth,
      margin: 1,
      color: { dark: '#1F2937', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [codigoPublico, qrWidth]);

  return (
    <div
      className={`${sizeClass} rounded-[14px] bg-white p-1.5 flex items-center justify-center shrink-0 shadow-sm border border-[#1F2937]/10`}
    >
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={`Código QR asignado a ${personName} (${codigoPublico})`}
          className="w-full h-full object-contain rounded-[8px]"
        />
      ) : (
        <QrCode className="w-8 h-8 text-[#0B6E6B]" aria-hidden="true" />
      )}
    </div>
  );
};
