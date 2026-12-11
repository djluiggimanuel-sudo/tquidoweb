import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type { Bracelet } from '../types/domain';

function sanitizeCsvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function downloadBatchCsv(batchName: string, bracelets: Bracelet[]): void {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://tquido.co';
  const rows = ['codigo,url,lote'];

  for (const b of bracelets) {
    const url = `${origin}/p/${b.codigoPublico}`;
    rows.push(
      [
        sanitizeCsvCell(b.codigoPublico),
        sanitizeCsvCell(url),
        sanitizeCsvCell(b.lote || batchName),
      ].join(',')
    );
  }

  const blob = new Blob(['\uFEFF' + rows.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lote-tquido-${batchName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function downloadBatchPdf(
  batchName: string,
  bracelets: Bracelet[]
): Promise<void> {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://tquido.co';

  // Hoja Carta vertical: varios QR por hoja (3 columnas x 4 filas = 12 QR por página)
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'letter',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // ~215.9 mm
  const cols = 3;
  const rows = 4;
  const perPage = cols * rows;
  const totalPages = Math.max(1, Math.ceil(bracelets.length / perPage));

  const marginX = 16;
  const startY = 30;
  const colWidth = (pageWidth - marginX * 2) / cols;
  const rowHeight = 58;
  const qrSize = 38;

  for (let i = 0; i < bracelets.length; i++) {
    const pageIndex = Math.floor(i / perPage);
    const indexInPage = i % perPage;

    if (i > 0 && indexInPage === 0) {
      doc.addPage();
    }

    if (indexInPage === 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(11, 110, 107); // #0B6E6B profundo
      doc.text('TQUiDO — Lote para impresión', marginX, 16);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(31, 41, 55);
      doc.text(
        `Lote: ${batchName}   ·   Cantidad: ${bracelets.length}   ·   Página ${pageIndex + 1} de ${totalPages}`,
        marginX,
        22
      );
      doc.setDrawColor(221, 243, 241);
      doc.line(marginX, 25, pageWidth - marginX, 25);
    }

    const col = indexInPage % cols;
    const row = Math.floor(indexInPage / cols);
    const cellX = marginX + col * colWidth;
    const cellY = startY + row * rowHeight;

    const item = bracelets[i];
    const targetUrl = `${origin}/p/${item.codigoPublico}`;
    const dataUrl = await QRCode.toDataURL(targetUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#1F2937', light: '#FFFFFF' },
    });

    // Marco suave de guía de corte
    doc.setDrawColor(232, 232, 232);
    doc.roundedRect(cellX + 2, cellY, colWidth - 4, rowHeight - 4, 3, 3);

    const qrX = cellX + (colWidth - qrSize) / 2;
    const qrY = cellY + 4;
    doc.addImage(dataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

    // Código único debajo de cada QR
    doc.setFont('courier', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(31, 41, 55);
    doc.text(item.codigoPublico, cellX + colWidth / 2, qrY + qrSize + 6, {
      align: 'center',
    });
  }

  doc.save(`lote-qr-${batchName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`);
}
