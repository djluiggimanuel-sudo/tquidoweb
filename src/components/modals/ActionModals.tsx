import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { Button } from '../ui/Button';

export type BraceletColorChoice = 'Turquesa' | 'Coral' | 'Amarillo' | 'Tinta';

interface BuyModalProps {
  open: boolean;
  initialColor?: BraceletColorChoice;
  onClose: () => void;
}

export const BuyBraceletModal: React.FC<BuyModalProps> = ({
  open,
  initialColor = 'Turquesa',
  onClose,
}) => {
  const [nombre, setNombre] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [ciudad, setCiudad] = useState('');
  const [cantidad, setCantidad] = useState('1');
  const [usoDestino, setUsoDestino] = useState('Pulsera para persona');
  const [color, setColor] = useState<BraceletColorChoice>(initialColor);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    setColor(initialColor);
  }, [initialColor]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || whatsapp.replace(/\D/g, '').length < 10 || !ciudad.trim()) {
      setError('Por favor escribe tu nombre, un WhatsApp válido en Colombia (10 dígitos) y tu ciudad.');
      return;
    }
    setError('');
    setSubmitted(true);
  };

  const resetAndClose = () => {
    setSubmitted(false);
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#042423]/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-comprar"
    >
      <div className="bg-white dark:bg-[#0B524F] rounded-[var(--tq-radio-lg)] max-w-lg w-full p-6 sm:p-8 shadow-[var(--tq-sombra)] border border-transparent dark:border-[#DDF3F1]/15 space-y-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="titulo-comprar" className="text-2xl font-extrabold text-[var(--tq-text)]">
              Pide tu pulsera o plaquita TQUiDO
            </h2>
            <p className="text-base text-[var(--tq-text-soft)] mt-1">
              Envíos a toda Colombia. Cada pulsera o plaquita para mascota llega con su código QR único listo para activar.
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="Cerrar ventana"
            className="min-h-[48px] min-w-[48px] rounded-full flex items-center justify-center hover:bg-[var(--tq-surface-brisa)] text-[var(--tq-text)] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {submitted ? (
          <div className="py-4 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#DCF5E8] text-[#14633F] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" strokeWidth={2} aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-xl font-extrabold text-[var(--tq-text)]">
                ¡Solicitud recibida, {nombre}!
              </h3>
              <p className="text-base text-[var(--tq-text)]">
                Nuestro equipo en Colombia te escribirá al WhatsApp{' '}
                <strong className="tabular-nums">{whatsapp}</strong> para coordinar tu pedido ({usoDestino}) en color{' '}
                <strong>{color}</strong> a <strong>{ciudad}</strong> ({cantidad}{' '}
                {cantidad === '1' ? 'unidad' : 'unidades'}).
              </p>
            </div>
            <Button variant="primary" fullWidth onClick={resetAndClose}>
              Listo
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="buy-name" className="block text-base font-bold text-[var(--tq-text)] mb-1.5">
                Tu nombre completo
              </label>
              <input
                id="buy-name"
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Carolina Gómez"
                className="tq-input"
              />
            </div>

            <div>
              <label htmlFor="buy-use" className="block text-base font-bold text-[var(--tq-text)] mb-1.5">
                ¿Para quién la usarás?
              </label>
              <select
                id="buy-use"
                value={usoDestino}
                onChange={(e) => setUsoDestino(e.target.value)}
                className="tq-input"
              >
                <option value="Pulsera para persona" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                  Pulsera para persona (niños, adultos, deportistas)
                </option>
                <option value="Plaquita para collar de mascota" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                  Plaquita QR para collar de mascota
                </option>
                <option value="Combo persona y mascota" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                  Combo familiar (persona + mascota)
                </option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="buy-wa" className="block text-base font-bold text-[var(--tq-text)] mb-1.5">
                  Celular / WhatsApp
                </label>
                <input
                  id="buy-wa"
                  type="tel"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="300 412 8890"
                  className="tq-input tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="buy-qty" className="block text-base font-bold text-[var(--tq-text)] mb-1.5">
                  Cantidad
                </label>
                <select
                  id="buy-qty"
                  value={cantidad}
                  onChange={(e) => setCantidad(e.target.value)}
                  className="tq-input"
                >
                  <option value="1" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                    1 unidad
                  </option>
                  <option value="2" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                    2 unidades (pack familiar)
                  </option>
                  <option value="3" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                    3 unidades
                  </option>
                  <option value="4" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                    4 o más unidades
                  </option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="buy-color" className="block text-base font-bold text-[var(--tq-text)] mb-1.5">
                  Color preferido
                </label>
                <select
                  id="buy-color"
                  value={color}
                  onChange={(e) => setColor(e.target.value as BraceletColorChoice)}
                  className="tq-input"
                >
                  <option value="Turquesa" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                    Turquesa
                  </option>
                  <option value="Coral" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                    Coral
                  </option>
                  <option value="Amarillo" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                    Amarillo
                  </option>
                  <option value="Tinta" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                    Tinta
                  </option>
                </select>
              </div>

              <div>
                <label htmlFor="buy-city" className="block text-base font-bold text-[var(--tq-text)] mb-1.5">
                  Ciudad y departamento
                </label>
                <input
                  id="buy-city"
                  type="text"
                  value={ciudad}
                  onChange={(e) => setCiudad(e.target.value)}
                  placeholder="Ej. Medellín, Antioquia"
                  className="tq-input"
                />
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="flex items-center gap-1.5 text-sm font-bold text-[#A3222D] bg-[#FDE4E6] px-3.5 py-2.5 rounded-[12px]"
              >
                <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                <span>{error}</span>
              </p>
            )}

            <div className="pt-2">
              <Button type="submit" variant="coral" fullWidth>
                Solicitar pulsera por WhatsApp
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
