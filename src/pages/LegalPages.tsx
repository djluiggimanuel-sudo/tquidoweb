import React from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { ScrollReveal } from '../components/ui/ScrollReveal';

interface LegalPageProps {
  mode: 'privacidad' | 'terminos';
  onBack: () => void;
}

export const LegalPage: React.FC<LegalPageProps> = ({ mode, onBack }) => {
  const privacySections = [
    { id: 'responsable', title: '1. Responsable del tratamiento' },
    { id: 'sensibles', title: '2. Datos sensibles y autorización expresa' },
    { id: 'finalidades', title: '3. Finalidades del tratamiento' },
    { id: 'derechos', title: '4. Derechos del titular (Habeas Data)' },
    { id: 'seguridad', title: '5. Seguridad, vigencia y aviso informativo' },
  ];

  const termsSections = [
    { id: 'naturaleza', title: '1. Naturaleza informativa de TQUiDO' },
    { id: 'responsabilidad', title: '2. Responsabilidad sobre la ficha' },
    { id: 'perdida', title: '3. Pérdida, desactivación y reemplazo' },
    { id: 'disponibilidad', title: '4. Disponibilidad técnica y ley aplicable' },
  ];

  return (
    <main className="max-w-[680px] mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="mb-6">
        <Button variant="secondary" onClick={onBack}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Volver al inicio
        </Button>
      </div>

      <ScrollReveal immediate variant="up">
        <article className="tq-card p-6 sm:p-10 space-y-7">
        {mode === 'privacidad' ? (
          <>
            <header className="space-y-2 border-b border-[#DDF3F1] dark:border-[#DDF3F1]/20 pb-6">
              <p className="text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">
                Cumplimiento Ley 1581 de 2012 y Decreto 1377 de 2013 · Colombia
              </p>
              <h1 className="text-2xl sm:text-[32px] font-extrabold text-[#1F2937] dark:text-[#FFF7EE] leading-tight">
                Política de Tratamiento de Datos Personales
              </h1>
              <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7]">
                Versión v1.0-CO-2026 · Guía técnica sujeta a validación jurídica final y registro ante la SIC antes de operación comercial.
              </p>
            </header>

            {/* Tabla de contenido */}
            <nav
              aria-label="Tabla de contenido"
              className="rounded-[16px] bg-[#FFF7EE] dark:bg-[#094644] p-4 sm:p-5 space-y-2"
            >
              <p className="text-sm font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">Tabla de contenido</p>
              <ul className="space-y-1.5 text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">
                {privacySections.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="hover:underline underline-offset-4">
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <section id="responsable" className="space-y-3 rounded-[16px] bg-[#DDF3F1]/65 dark:bg-[#116A67] p-5">
              <div className="flex items-center gap-2 text-[#0B6E6B] dark:text-[#7CE3DD]">
                <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
                <h2 className="text-lg sm:text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                  1. Responsable del tratamiento
                </h2>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm sm:text-base text-[#1F2937] dark:text-[#FFF7EE]">
                <div>
                  <dt className="font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">Razón social / Titular responsable</dt>
                  <dd>[Nombre o Razón Social del Responsable – TQUiDO Colombia]</dd>
                </div>
                <div>
                  <dt className="font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">NIT o documento de identificación</dt>
                  <dd>[NIT / Cédula del Responsable]</dd>
                </div>
                <div>
                  <dt className="font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">Domicilio y ciudad</dt>
                  <dd>[Dirección física, Ciudad, Colombia]</dd>
                </div>
                <div>
                  <dt className="font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">Correo para Habeas Data</dt>
                  <dd className="font-mono text-sm sm:text-base">[privacidad@tquido.co]</dd>
                </div>
                <div>
                  <dt className="font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">Teléfono / WhatsApp de atención</dt>
                  <dd className="tabular-nums">[+57 310 555 0199]</dd>
                </div>
                <div>
                  <dt className="font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">Canal en la app</dt>
                  <dd>Panel familiar → Configuración y ayuda</dd>
                </div>
              </dl>
            </section>

            <section id="sensibles" className="space-y-2">
              <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                2. Datos sensibles y autorización expresa
              </h2>
              <p className="text-base text-[#1F2937]/90 dark:text-[#CBEAE7] leading-relaxed">
                La información relacionada con cuidados, alergias, medicamentos, tipo de sangre o discapacidad constituye <strong className="dark:text-[#FFF7EE]">datos sensibles</strong> conforme al artículo 5 de la Ley 1581 de 2012. Su suministro es completamente facultativo y requiere autorización expresa, previa e informada (casilla sin premarcar) del titular o de su representante legal cuando se trate de niños, niñas, adolescentes o adultos bajo cuidado o tutela.
              </p>
            </section>

            <section id="finalidades" className="space-y-2">
              <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                3. Finalidades del tratamiento
              </h2>
              <ul className="list-disc pl-6 space-y-2 text-base text-[#1F2937]/90 dark:text-[#CBEAE7] leading-relaxed">
                <li>Mostrar en la ficha pública únicamente los campos que la familia haya marcado como públicos al escanearse el código QR si la persona necesita ayuda.</li>
                <li>Facilitar la llamada telefónica o mensaje por WhatsApp hacia los contactos familiares registrados.</li>
                <li>Registrar la fecha, hora y ubicación aproximada de cada escaneo (únicamente cuando quien escanea autoriza en su navegador) para avisar a la familia.</li>
                <li>Permitir a los familiares autorizados administrar, actualizar, activar el modo perdido, desactivar o reemplazar sus pulseras.</li>
              </ul>
            </section>

            <section id="derechos" className="space-y-2">
              <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                4. Derechos del titular (Habeas Data)
              </h2>
              <p className="text-base text-[#1F2937]/90 dark:text-[#CBEAE7] leading-relaxed">
                De acuerdo con la Ley 1581 de 2012, tienes derecho en cualquier momento a:
              </p>
              <ul className="list-disc pl-6 space-y-2 text-base text-[#1F2937]/90 dark:text-[#CBEAE7] leading-relaxed">
                <li><strong className="dark:text-[#FFF7EE]">Consultar</strong> tus fichas, historial de escaneos y la fecha, hora y versión de tu consentimiento desde tu panel familiar.</li>
                <li><strong className="dark:text-[#FFF7EE]">Corregir o actualizar</strong> los datos de cada persona y encender o apagar los interruptores Público / Privado con efecto inmediato.</li>
                <li><strong className="dark:text-[#FFF7EE]">Eliminar una ficha</strong> individual de forma permanente desde la pestaña &ldquo;Pulsera&rdquo; en el detalle de la pulsera.</li>
                <li><strong className="dark:text-[#FFF7EE]">Revocar tu autorización y borrar tu cuenta completa</strong> con todos tus perfiles, avisos y membresías desde &ldquo;Configuración y ayuda&rdquo;, o escribiendo al correo de contacto del responsable.</li>
              </ul>
            </section>

            <section id="seguridad" className="space-y-2">
              <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                5. Seguridad, vigencia y aviso informativo
              </h2>
              <p className="text-base text-[#1F2937]/90 dark:text-[#CBEAE7] leading-relaxed">
                Cada aceptación queda registrada con fecha, hora y versión de esta política. Los campos privados nunca viajan hacia la página pública del QR, las rutas administrativas están protegidas por rol en el servidor y las fichas públicas incluyen etiqueta <code>noindex</code>. TQUiDO es informativo: no es un dispositivo médico ni un rastreador GPS. Los datos permanecen vigentes mientras mantengas activa tu cuenta o hasta que ejerzas tu derecho de supresión.
              </p>
            </section>
          </>
        ) : (
          <>
            <header className="space-y-2 border-b border-[#DDF3F1] dark:border-[#DDF3F1]/20 pb-6">
              <p className="text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">
                Condiciones de servicio · República de Colombia
              </p>
              <h1 className="text-2xl sm:text-[32px] font-extrabold text-[#1F2937] dark:text-[#FFF7EE] leading-tight">
                Términos y Condiciones de Uso
              </h1>
              <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7]">
                Versión v1.0-CO-2026 · Responsable: [Nombre o Razón Social – TQUiDO Colombia] · Contacto: [privacidad@tquido.co]
              </p>
            </header>

            {/* Tabla de contenido */}
            <nav
              aria-label="Tabla de contenido"
              className="rounded-[16px] bg-[#FFF7EE] dark:bg-[#094644] p-4 sm:p-5 space-y-2"
            >
              <p className="text-sm font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">Tabla de contenido</p>
              <ul className="space-y-1.5 text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">
                {termsSections.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="hover:underline underline-offset-4">
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <section id="naturaleza" className="space-y-2">
              <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                1. Naturaleza informativa de TQUiDO
              </h2>
              <p className="text-base text-[#1F2937]/90 dark:text-[#CBEAE7] leading-relaxed">
                TQUiDO comercializa pulseras físicas con código QR vinculadas a fichas digitales configuradas por cada familia. <strong className="dark:text-[#FFF7EE]">TQUiDO es informativo: no es un dispositivo médico ni un rastreador GPS, y no reemplaza la atención médica profesional. La ubicación solo se comparte si quien escanea la pulsera lo autoriza expresamente en su navegador.</strong>
              </p>
            </section>

            <section id="responsabilidad" className="space-y-2">
              <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                2. Responsabilidad sobre la ficha
              </h2>
              <p className="text-base text-[#1F2937]/90 dark:text-[#CBEAE7] leading-relaxed">
                El administrador familiar es responsable de la veracidad y actualización de los números familiares, así como de elegir qué campos quedan públicos o privados. Cuando la pulsera pertenezca a un menor de edad o a una persona bajo cuidado o tutela, la activación debe realizarla su representante legal autorizado.
              </p>
            </section>

            <section id="perdida" className="space-y-2">
              <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                3. Pérdida, desactivación y reemplazo
              </h2>
              <p className="text-base text-[#1F2937]/90 dark:text-[#CBEAE7] leading-relaxed">
                Si una pulsera física se extravía o es vulnerada, la familia puede desactivarla o reemplazarla al instante desde su panel para que el código anterior muestre un mensaje neutro sin información personal. El administrador maestro también podrá bloquear pulseras o cuentas ante uso indebido o solicitud del titular.
              </p>
            </section>

            <section id="disponibilidad" className="space-y-2">
              <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                4. Disponibilidad técnica y ley aplicable
              </h2>
              <p className="text-base text-[#1F2937]/90 dark:text-[#CBEAE7] leading-relaxed">
                La visualización completa de una ficha nueva requiere conexión móvil o Wi-Fi en el teléfono de quien escanea el QR. Estos términos se rigen por las leyes de la República de Colombia. Para dudas o soporte escribe al correo o WhatsApp del responsable indicado arriba.
              </p>
            </section>
          </>
        )}
        </article>
      </ScrollReveal>
    </main>
  );
};
