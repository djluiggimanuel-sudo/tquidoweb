import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Ban,
  Check,
  CheckSquare,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  PawPrint,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
  User as UserIcon,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AssignedQrPreview } from '../components/ui/AssignedQrPreview';
import { Button } from '../components/ui/Button';
import { StatusChip } from '../components/ui/StatusChip';
import { Toast } from '../components/ui/Toast';
import { TquidoLoader } from '../components/ui/TquidoLoader';
import { TquidoLogo } from '../components/ui/TquidoLogo';
import {
  assignMaestroBraceletsBulk,
  createMaestroBatch,
  getBatchBracelets,
  getMaestroOverview,
  MaestroBraceletRow,
  MaestroOverviewResponse,
  reassignMaestroBracelet,
  updateMaestroBraceletStatus,
  updateMaestroUserStatus,
} from '../services/maestroService';
import type { Batch, Bracelet, ProfileSubjectType, User } from '../types/domain';
import { downloadBatchCsv, downloadBatchPdf } from '../utils/qrBatchExport';

function generateTempPassword(length = 10): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
  const bytes = new Uint8Array(length);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

interface MaestroDashboardPageProps {
  user: User;
  onLogout: () => void;
  onOpenPublicProfile: (codigoPublico: string) => void;
}

type MaestroSection = 'resumen' | 'usuarios' | 'pulseras' | 'lotes' | 'auditoria';

export const MaestroDashboardPage: React.FC<MaestroDashboardPageProps> = ({
  user,
  onLogout,
  onOpenPublicProfile,
}) => {
  const [section, setSection] = useState<MaestroSection>('resumen');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [data, setData] = useState<MaestroOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  // Filtros Usuarios
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'todos' | 'activo' | 'bloqueado'>('todos');

  // Filtros Pulseras
  const [braceletSearch, setBraceletSearch] = useState('');
  const [braceletStatusFilter, setBraceletStatusFilter] = useState<
    'todas' | 'activa' | 'sin_activar' | 'desactivada' | 'perdida' | 'modo_perdido'
  >('todas');
  const [braceletBatchFilter, setBraceletBatchFilter] = useState<string>('todos');
  const [selectedBraceletIds, setSelectedBraceletIds] = useState<string[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Reasignar modal (individual existente)
  const [reassignTarget, setReassignTarget] = useState<MaestroBraceletRow | null>(null);
  const [reassignOwnerId, setReassignOwnerId] = useState<string>('');

  // Asignación masiva / rápida a comprador (1 o varios QR)
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkSourceMode, setBulkSourceMode] = useState<'selected' | 'batch_pool'>('selected');
  const [bulkBatchName, setBulkBatchName] = useState('');
  const [bulkTakeCount, setBulkTakeCount] = useState('1');
  const [bulkBuyerMode, setBulkBuyerMode] = useState<'existing' | 'new'>('existing');
  const [bulkTargetUserId, setBulkTargetUserId] = useState('');
  const [newBuyerNombre, setNewBuyerNombre] = useState('');
  const [newBuyerCorreo, setNewBuyerCorreo] = useState('');
  const [newBuyerTelefono, setNewBuyerTelefono] = useState('');
  const [newBuyerPassword, setNewBuyerPassword] = useState(() => generateTempPassword(10));
  const [bulkActivateNow, setBulkActivateNow] = useState(false);
  const [bulkProfileType, setBulkProfileType] = useState<ProfileSubjectType>('persona');
  const [bulkCity, setBulkCity] = useState('Bogotá');
  const [bulkBaseName, setBulkBaseName] = useState('');
  const [bulkSubmitting, setBulkSubmitting] = useState(false);
  const [lastAssignmentSummary, setLastAssignmentSummary] = useState<{
    buyerName: string;
    buyerEmail: string;
    tempPassword?: string;
    codes: string[];
    activatedNow: boolean;
  } | null>(null);

  // Generador de lotes
  const [batchName, setBatchName] = useState('');
  const [batchCount, setBatchCount] = useState('100');
  const [creatingBatch, setCreatingBatch] = useState(false);
  const [lastCreatedBatch, setLastCreatedBatch] = useState<{
    batch: Batch;
    bracelets: Bracelet[];
  } | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setError('');
    try {
      const overview = await getMaestroOverview();
      setData(overview);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No pudimos cargar el panel maestro desde el servidor.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const showToast = (msg: string) => {
    setActionMsg(msg);
    window.setTimeout(() => setActionMsg(''), 4000);
  };

  const filteredUsers = useMemo(() => {
    if (!data) return [];
    const q = userSearch.trim().toLowerCase();
    return data.users.filter((u) => {
      if (userStatusFilter !== 'todos' && u.estado !== userStatusFilter) return false;
      if (!q) return true;
      return (
        u.nombre.toLowerCase().includes(q) ||
        u.correo.toLowerCase().includes(q) ||
        u.telefono.toLowerCase().includes(q)
      );
    });
  }, [data, userSearch, userStatusFilter]);

  const availableBatchNames = useMemo(() => {
    if (!data) return [];
    const set = new Set<string>();
    for (const b of data.batches) set.add(b.nombre);
    for (const br of data.bracelets) {
      if (br.lote) set.add(br.lote);
    }
    return Array.from(set);
  }, [data]);

  const freePoolCountByBatch = useMemo(() => {
    const map = new Map<string, number>();
    if (!data) return map;
    for (const br of data.bracelets) {
      if (br.estado === 'sin_activar' && !br.ownerId) {
        map.set(br.lote, (map.get(br.lote) || 0) + 1);
      }
    }
    return map;
  }, [data]);

  const filteredBracelets = useMemo(() => {
    if (!data) return [];
    const q = braceletSearch.trim().toLowerCase();
    return data.bracelets.filter((b) => {
      if (braceletBatchFilter !== 'todos' && b.lote !== braceletBatchFilter) {
        return false;
      }
      if (braceletStatusFilter === 'modo_perdido') {
        if (!b.modoPerdido) return false;
      } else if (braceletStatusFilter !== 'todas' && b.estado !== braceletStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        b.codigoPublico.toLowerCase().includes(q) ||
        b.lote.toLowerCase().includes(q) ||
        (b.personaNombre || '').toLowerCase().includes(q) ||
        (b.ownerNombre || '').toLowerCase().includes(q) ||
        (b.ownerCorreo || '').toLowerCase().includes(q)
      );
    });
  }, [data, braceletSearch, braceletStatusFilter, braceletBatchFilter]);

  const selectedBraceletsList = useMemo(() => {
    if (!data || selectedBraceletIds.length === 0) return [];
    const set = new Set(selectedBraceletIds);
    return data.bracelets.filter((b) => set.has(b.id));
  }, [data, selectedBraceletIds]);

  const previewPoolBracelets = useMemo(() => {
    if (!data || !bulkBatchName) return [];
    const qty = Number(bulkTakeCount);
    if (!Number.isInteger(qty) || qty < 1) return [];
    return data.bracelets
      .filter((b) => b.lote === bulkBatchName && b.estado === 'sin_activar' && !b.ownerId)
      .slice(0, Math.min(200, qty));
  }, [data, bulkBatchName, bulkTakeCount]);

  const handleToggleUserBlock = async (userId: string, currentEstado: 'activo' | 'bloqueado') => {
    setError('');
    const nextEstado = currentEstado === 'bloqueado' ? 'activo' : 'bloqueado';
    try {
      await updateMaestroUserStatus(userId, nextEstado);
      await loadOverview();
      showToast(
        nextEstado === 'bloqueado'
          ? 'Usuario bloqueado en el servidor y auditado.'
          : 'Usuario desbloqueado y auditado.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos actualizar el usuario.');
    }
  };

  const handleToggleBraceletBlock = async (b: MaestroBraceletRow) => {
    setError('');
    const nextEstado = b.estado === 'desactivada' || b.estado === 'perdida' ? 'activa' : 'desactivada';
    try {
      await updateMaestroBraceletStatus(b.id, nextEstado);
      await loadOverview();
      showToast(
        nextEstado === 'desactivada'
          ? `Pulsera ${b.codigoPublico} bloqueada al instante.`
          : `Pulsera ${b.codigoPublico} reactivada.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos cambiar el estado de la pulsera.');
    }
  };

  const handleConfirmReassign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reassignTarget) return;
    setError('');
    try {
      await reassignMaestroBracelet(reassignTarget.id, reassignOwnerId || null);
      setReassignTarget(null);
      await loadOverview();
      showToast('QR reasignado y registrado en auditoría.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos reasignar el QR.');
    }
  };

  const openBulkAssignModal = (opts: {
    mode: 'selected' | 'batch_pool';
    braceletIds?: string[];
    batchName?: string;
  }) => {
    setError('');
    setBulkSourceMode(opts.mode);
    if (opts.braceletIds) {
      setSelectedBraceletIds(opts.braceletIds);
    }
    const defaultBatch =
      opts.batchName ||
      (braceletBatchFilter !== 'todos' ? braceletBatchFilter : '') ||
      availableBatchNames.find((name) => (freePoolCountByBatch.get(name) || 0) > 0) ||
      availableBatchNames[0] ||
      '';
    setBulkBatchName(defaultBatch);
    setBulkTakeCount('1');
    const firstActiveUser = data?.users.find((u) => u.estado === 'activo');
    setBulkTargetUserId((prev) => prev || firstActiveUser?.id || '');
    setBulkBuyerMode(data && data.users.length > 0 ? 'existing' : 'new');
    setNewBuyerNombre('');
    setNewBuyerCorreo('');
    setNewBuyerTelefono('');
    setNewBuyerPassword(generateTempPassword(10));
    setBulkActivateNow(false);
    setBulkProfileType('persona');
    setBulkBaseName('');
    setBulkModalOpen(true);
  };

  const handleConfirmBulkAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (bulkSourceMode === 'selected' && selectedBraceletIds.length === 0) {
      setError('Selecciona al menos un código QR para asignar.');
      return;
    }
    if (bulkSourceMode === 'batch_pool') {
      const qty = Number(bulkTakeCount);
      if (!bulkBatchName) {
        setError('Elige el lote del cual tomarás los códigos QR.');
        return;
      }
      if (!Number.isInteger(qty) || qty < 1 || qty > 200) {
        setError('La cantidad debe ser un número entero entre 1 y 200.');
        return;
      }
    }

    if (bulkBuyerMode === 'existing' && !bulkTargetUserId) {
      setError('Selecciona un usuario familiar existente o crea un comprador nuevo.');
      return;
    }
    if (bulkBuyerMode === 'new') {
      if (newBuyerNombre.trim().length < 2) {
        setError('Escribe el nombre completo del comprador.');
        return;
      }
      if (!newBuyerCorreo.includes('@') || !newBuyerCorreo.includes('.')) {
        setError('Ingresa un correo electrónico válido.');
        return;
      }
      if (newBuyerTelefono.replace(/\D/g, '').length < 10) {
        setError('Ingresa un celular de 10 dígitos.');
        return;
      }
      if (newBuyerPassword.length < 6) {
        setError('La contraseña temporal debe tener mínimo 6 caracteres.');
        return;
      }
    }

    setBulkSubmitting(true);
    try {
      const result = await assignMaestroBraceletsBulk({
        braceletIds:
          bulkSourceMode === 'selected'
            ? selectedBraceletIds
            : previewPoolBracelets.length === Number(bulkTakeCount)
              ? previewPoolBracelets.map((b) => b.id)
              : undefined,
        fromBatchName: bulkSourceMode === 'batch_pool' ? bulkBatchName : undefined,
        takeCount: bulkSourceMode === 'batch_pool' ? Number(bulkTakeCount) : undefined,
        targetUserId: bulkBuyerMode === 'existing' ? bulkTargetUserId : undefined,
        newBuyer:
          bulkBuyerMode === 'new'
            ? {
                nombre: newBuyerNombre.trim(),
                correo: newBuyerCorreo.trim(),
                telefono: newBuyerTelefono.trim(),
                password: newBuyerPassword,
              }
            : undefined,
        activateNow: bulkActivateNow,
        defaultProfile: bulkActivateNow
          ? {
              tipoPerfil: bulkProfileType,
              ciudad: bulkCity.trim() || 'Colombia',
              nombreBase: bulkBaseName.trim() || undefined,
            }
          : undefined,
      });

      setLastAssignmentSummary({
        buyerName: result.buyer.nombre,
        buyerEmail: result.buyer.correo,
        tempPassword: result.createdNewBuyer ? newBuyerPassword : undefined,
        codes: result.assignedCodes,
        activatedNow: result.activatedNow,
      });
      setSelectedBraceletIds([]);
      setBulkModalOpen(false);
      await loadOverview();
      showToast(
        `¡Listo! Se asignaron ${result.assignedCount} QR a ${result.buyer.nombre}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos asignar los códigos QR.');
    } finally {
      setBulkSubmitting(false);
    }
  };

  const toggleSelectBracelet = (id: string) => {
    setSelectedBraceletIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectFreeFromVisible = (limit?: number) => {
    const freeIds = filteredBracelets
      .filter((b) => b.estado === 'sin_activar' && !b.ownerId)
      .map((b) => b.id);
    setSelectedBraceletIds(limit ? freeIds.slice(0, limit) : freeIds);
  };

  const handleCopyPublicLink = async (codigoPublico: string) => {
    const url = `${window.location.origin}/p/${codigoPublico}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(codigoPublico);
      window.setTimeout(() => setCopiedCode(null), 2500);
    } catch {
      showToast(`Enlace del QR: ${url}`);
    }
  };

  const executeCreateBatch = async (nameToUse: string, qtyToUse: number) => {
    setCreatingBatch(true);
    setError('');
    try {
      const created = await createMaestroBatch(nameToUse, qtyToUse);
      setLastCreatedBatch(created);
      setBatchName('');
      await loadOverview();
      showToast(`Lote "${created.batch.nombre}" generado con ${created.bracelets.length} QR listos.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos generar el lote.');
    } finally {
      setCreatingBatch(false);
    }
  };

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const qty = Number(batchCount);
    if (!batchName.trim()) {
      setError('Escribe un nombre para el lote de QR.');
      return;
    }
    if (!Number.isInteger(qty) || qty < 1 || qty > 200) {
      setError('La cantidad debe ser un número entero entre 1 y 200.');
      return;
    }
    await executeCreateBatch(batchName.trim(), qty);
  };

  const handleQuickCreate100 = async () => {
    const stamp = new Date().toLocaleString('es-CO', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
    const autoName = batchName.trim() || `Stock 100 QR · ${stamp}`;
    setBatchCount('100');
    await executeCreateBatch(autoName, 100);
  };

  const handleExportExistingBatch = async (batchId: string, format: 'pdf' | 'csv') => {
    setExportingId(`${batchId}_${format}`);
    setError('');
    try {
      const res = await getBatchBracelets(batchId);
      if (format === 'csv') {
        downloadBatchCsv(res.batch.nombre, res.bracelets);
      } else {
        await downloadBatchPdf(res.batch.nombre, res.bracelets);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos exportar el lote.');
    } finally {
      setExportingId(null);
    }
  };

  const navItems: { id: MaestroSection; label: string; icon: React.ReactNode }[] = [
    { id: 'resumen', label: 'Resumen', icon: <LayoutDashboard className="w-5 h-5" aria-hidden="true" /> },
    { id: 'usuarios', label: 'Usuarios', icon: <Users className="w-5 h-5" aria-hidden="true" /> },
    { id: 'pulseras', label: 'Pulseras', icon: <QrCode className="w-5 h-5" aria-hidden="true" /> },
    { id: 'lotes', label: 'Lotes QR (PDF/CSV)', icon: <FileSpreadsheet className="w-5 h-5" aria-hidden="true" /> },
    { id: 'auditoria', label: 'Auditoría', icon: <ClipboardList className="w-5 h-5" aria-hidden="true" /> },
  ];

  const selectSection = (next: MaestroSection) => {
    setSection(next);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#FFF7EE] dark:bg-[#073C3A] flex flex-col lg:flex-row">
      {/* Barra superior en móvil / tablet en turquesa oscuro profundo */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#1F2937] dark:bg-[#062F2D] text-white border-b border-white/10 px-4 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <TquidoLogo color="#FFFFFF" ring="#FFFFFF" accent="#FF7A59" width={120} />
          <span className="text-xs font-bold text-[#DDF3F1] border-l border-white/20 pl-2.5">
            Maestro
          </span>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label={mobileMenuOpen ? 'Cerrar menú maestro' : 'Abrir menú maestro'}
          aria-expanded={mobileMenuOpen}
          className="min-h-[48px] min-w-[48px] rounded-full flex items-center justify-center text-white hover:bg-white/10 cursor-pointer"
        >
          {mobileMenuOpen ? <X className="w-6 h-6" aria-hidden="true" /> : <Menu className="w-6 h-6" aria-hidden="true" />}
        </button>
      </header>

      {/* Menú móvil desplegable */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#1F2937] dark:bg-[#062F2D] text-white border-b border-white/15 px-4 py-3 space-y-1.5">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={section === item.id ? 'page' : undefined}
              onClick={() => selectSection(item.id)}
              className={`w-full min-h-[48px] px-4 rounded-full text-left font-bold flex items-center gap-3 cursor-pointer ${
                section === item.id
                  ? 'bg-[#FF7A59] text-[#1F2937]'
                  : 'text-white/90 hover:bg-white/10'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={onLogout}
            className="w-full min-h-[48px] px-4 rounded-full text-left font-bold text-[#FDE4E6] hover:bg-white/10 flex items-center gap-3 cursor-pointer"
          >
            <LogOut className="w-5 h-5" aria-hidden="true" />
            <span>Cerrar sesión maestro</span>
          </button>
        </div>
      )}

      {/* Barra lateral en tinta con logo negativo */}
      <aside className="hidden lg:flex lg:w-68 lg:shrink-0 bg-[#1F2937] dark:bg-[#062F2D] dark:border-r dark:border-[#DDF3F1]/15 text-white flex-col justify-between p-5 sticky top-0 h-screen">
        <div className="space-y-7">
          <div className="px-2 space-y-1.5">
            <TquidoLogo color="#FFFFFF" ring="#FFFFFF" accent="#FF7A59" width={155} />
            <p className="text-xs font-bold text-[#DDF3F1] tracking-wide">
              Panel Administrador Maestro
            </p>
          </div>

          <nav aria-label="Menú del panel maestro" className="space-y-1.5">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={section === item.id ? 'page' : undefined}
                onClick={() => selectSection(item.id)}
                className={`w-full min-h-[48px] px-4 rounded-full text-left text-sm font-bold flex items-center gap-3 transition-colors cursor-pointer ${
                  section === item.id
                    ? 'bg-[#FF7A59] text-[#1F2937]'
                    : 'text-white/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="pt-4 border-t border-white/15 space-y-3">
          <div className="px-2">
            <p className="text-sm font-bold text-white truncate">{user.nombre}</p>
            <p className="text-xs text-[#DDF3F1] truncate">{user.correo}</p>
          </div>
          <Button variant="secondary" fullWidth onClick={onLogout}>
            <LogOut className="w-4 h-4" aria-hidden="true" />
            Cerrar sesión
          </Button>
        </div>
      </aside>

      {/* Contenido principal */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-[30px] font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
              {navItems.find((i) => i.id === section)?.label}
            </h1>
            <p className="text-sm sm:text-base text-[#6B7280] dark:text-[#CBEAE7]">
              Control maestro protegido en servidor · Cada acción queda en auditoría.
            </p>
          </div>

          <Button
            variant="coral"
            onClick={() => selectSection('lotes')}
            className="self-start sm:self-auto"
          >
            <QrCode className="w-4 h-4" aria-hidden="true" />
            Generar lote QR
          </Button>
        </header>

        {loading || !data ? (
          <TquidoLoader />
        ) : (
          <>
            {/* SECCIÓN 1: RESUMEN CON MÉTRICAS */}
            {section === 'resumen' && (
              <div className="space-y-6">
                <section aria-label="Métricas generales" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  <div className="tq-card p-6 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-[#6B7280] dark:text-[#CBEAE7]">Usuarios</p>
                      <span className="w-9 h-9 rounded-[12px] bg-[#DDF3F1] dark:bg-[#116A67] text-[#0B6E6B] dark:text-[#7CE3DD] flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="text-3xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE] tabular-nums">
                      {data.metrics.totalUsuarios}
                    </p>
                    <p className="text-sm text-[#14633F] dark:text-[#7CE3DD] font-bold tabular-nums">
                      {data.metrics.usuariosActivos} activos
                    </p>
                  </div>

                  <div className="tq-card p-6 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-[#6B7280] dark:text-[#CBEAE7]">Pulseras activas</p>
                      <span className="w-9 h-9 rounded-[12px] bg-[#DDF3F1] dark:bg-[#116A67] text-[#0B6E6B] dark:text-[#7CE3DD] flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="text-3xl font-extrabold text-[#0B6E6B] dark:text-[#7CE3DD] tabular-nums">
                      {data.metrics.pulserasActivas}
                    </p>
                    <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7] tabular-nums">
                      {data.metrics.pulserasBloqueadasOPerdidas} desactivadas o perdidas
                    </p>
                  </div>

                  <div className="tq-card p-6 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-[#6B7280] dark:text-[#CBEAE7]">Sin activar</p>
                      <span className="w-9 h-9 rounded-[12px] bg-[#DDF3F1] dark:bg-[#116A67] text-[#0B6E6B] dark:text-[#7CE3DD] flex items-center justify-center shrink-0">
                        <QrCode className="w-5 h-5" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="text-3xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE] tabular-nums">
                      {data.metrics.pulserasSinActivar}
                    </p>
                    <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7]">Listas para entregar</p>
                  </div>

                  <div className="tq-card p-6 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-[#6B7280] dark:text-[#CBEAE7]">Escaneos del mes</p>
                      <span className="w-9 h-9 rounded-[12px] bg-[#DDF3F1] dark:bg-[#116A67] text-[#0B6E6B] dark:text-[#7CE3DD] flex items-center justify-center shrink-0">
                        <Activity className="w-5 h-5" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="text-3xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE] tabular-nums">
                      {data.metrics.escaneosDelMes}
                    </p>
                    <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7] tabular-nums">
                      {data.metrics.totalEscaneos} acumulados en total
                    </p>
                  </div>
                </section>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <section className="tq-card p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-lg font-extrabold text-[#1F2937] dark:text-[#FFF7EE] flex items-center gap-2">
                        <Activity className="w-5 h-5 text-[#0B6E6B] dark:text-[#7CE3DD]" aria-hidden="true" />
                        Últimos movimientos de auditoría
                      </h2>
                      <button
                        type="button"
                        onClick={() => selectSection('auditoria')}
                        className="min-h-[48px] px-3 rounded-full inline-flex items-center text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD] hover:underline cursor-pointer shrink-0"
                      >
                        Ver todo
                      </button>
                    </div>
                    {data.auditLogs.length === 0 ? (
                      <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7] py-4">
                        Todavía no hay movimientos en la auditoría.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#DDF3F1] dark:divide-[#DDF3F1]/15">
                        {data.auditLogs.slice(0, 5).map((log) => (
                          <div key={log.id} className="py-3 space-y-0.5">
                            <div className="flex items-center justify-between gap-2 text-sm">
                              <span className="font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">{log.accion}</span>
                              <span className="text-[#6B7280] dark:text-[#CBEAE7] tabular-nums">
                                {new Date(log.fecha).toLocaleString('es-CO', {
                                  dateStyle: 'short',
                                  timeStyle: 'short',
                                })}
                              </span>
                            </div>
                            <p className="text-sm text-[#1F2937] dark:text-[#FFF7EE]">{log.detalle}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="tq-card p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-lg font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                        Lotes recientes
                      </h2>
                      <button
                        type="button"
                        onClick={() => selectSection('lotes')}
                        className="min-h-[48px] px-3 rounded-full inline-flex items-center text-sm font-bold text-[#0B6E6B] dark:text-[#7CE3DD] hover:underline cursor-pointer shrink-0"
                      >
                        Crear lote
                      </button>
                    </div>
                    {data.batches.length === 0 ? (
                      <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7] py-4">
                        Aún no has creado lotes de códigos QR.
                      </p>
                    ) : (
                      <div className="divide-y divide-[#DDF3F1] dark:divide-[#DDF3F1]/15">
                        {data.batches.slice(0, 5).map((b) => (
                          <div
                            key={b.id}
                            className="py-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-[#1F2937] dark:text-[#FFF7EE] truncate">{b.nombre}</p>
                              <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7] tabular-nums">
                                {b.creadasEnLote} pulseras · {b.sinActivarEnLote} sin activar
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleExportExistingBatch(b.id, 'pdf')}
                              disabled={exportingId === `${b.id}_pdf`}
                              className="min-h-[48px] px-4 rounded-full bg-[#DDF3F1] dark:bg-[#116A67] text-sm font-bold text-[#0B6E6B] dark:text-[#FFF7EE] hover:bg-[#0B6E6B] hover:text-white dark:hover:bg-[#DDF3F1] dark:hover:text-[#073C3A] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                            >
                              {exportingId === `${b.id}_pdf` ? 'Generando...' : 'PDF'}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              </div>
            )}

            {/* SECCIÓN 2: TABLA DE USUARIOS */}
            {section === 'usuarios' && (
              <section className="tq-card p-5 sm:p-7 space-y-5">
                <div className="flex flex-col md:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search
                      className="w-4 h-4 text-[#6B7280] dark:text-[#CBEAE7] absolute left-4 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      aria-label="Buscar usuarios por nombre, correo o teléfono"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Buscar por nombre, correo o teléfono..."
                      className="tq-input pl-11"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#DDF3F1] dark:bg-[#094644] rounded-full">
                    {(['todos', 'activo', 'bloqueado'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setUserStatusFilter(st)}
                        className={`min-h-[48px] px-4 rounded-full text-sm font-bold capitalize cursor-pointer transition-colors ${
                          userStatusFilter === st
                            ? 'bg-white dark:bg-[#0B524F] text-[#0B6E6B] dark:text-[#FFF7EE] shadow-sm'
                            : 'text-[#1F2937] dark:text-[#CBEAE7]'
                        }`}
                      >
                        {st === 'todos' ? 'Todos' : st === 'activo' ? 'Activos' : 'Bloqueados'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#DDF3F1] dark:border-[#DDF3F1]/20 text-sm font-bold text-[#6B7280] dark:text-[#CBEAE7]">
                        <th className="py-3 pr-4">Usuario</th>
                        <th className="py-3 px-3">Contacto</th>
                        <th className="py-3 px-3">Pulseras</th>
                        <th className="py-3 px-3">Estado</th>
                        <th className="py-3 pl-3 text-right">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DDF3F1] dark:divide-[#DDF3F1]/15 text-sm">
                      {filteredUsers.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-[#6B7280] dark:text-[#CBEAE7]">
                            No hay usuarios que coincidan con tu búsqueda.
                          </td>
                        </tr>
                      ) : (
                        filteredUsers.map((u) => (
                          <tr key={u.id} className="hover:bg-[#FFF7EE]/60 dark:hover:bg-[#094644]/60">
                            <td className="py-3.5 pr-4">
                              <p className="font-bold text-[#1F2937] dark:text-[#FFF7EE]">{u.nombre}</p>
                              <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7] tabular-nums">
                                Registro: {new Date(u.fechaCreacion).toLocaleDateString('es-CO')}
                              </p>
                            </td>
                            <td className="py-3.5 px-3">
                              <p className="text-[#1F2937] dark:text-[#FFF7EE]">{u.correo}</p>
                              <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7] tabular-nums">{u.telefono}</p>
                            </td>
                            <td className="py-3.5 px-3 tabular-nums text-[#1F2937] dark:text-[#FFF7EE]">
                              {u.pulserasPropias} propias · {u.pulserasAdministradas} totales
                            </td>
                            <td className="py-3.5 px-3">
                              <StatusChip
                                variant={u.estado === 'activo' ? 'activa' : 'modo_perdido'}
                                icon={
                                  u.estado === 'activo' ? (
                                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                                  ) : (
                                    <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                                  )
                                }
                              >
                                {u.estado === 'activo' ? 'Activo' : 'Bloqueado'}
                              </StatusChip>
                            </td>
                            <td className="py-3.5 pl-3 text-right">
                              <Button
                                variant={u.estado === 'activo' ? 'danger' : 'primary'}
                                onClick={() => handleToggleUserBlock(u.id, u.estado)}
                              >
                                {u.estado === 'activo' ? 'Bloquear' : 'Desbloquear'}
                              </Button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* SECCIÓN 3: TABLA DE PULSERAS */}
            {section === 'pulseras' && (
              <section className="tq-card p-5 sm:p-7 space-y-5">
                {lastAssignmentSummary && (
                  <div className="rounded-[20px] bg-[#DCF5E8] dark:bg-[#114D3A] border border-[#0B6E6B]/20 dark:border-[#7CE3DD]/30 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="font-extrabold text-[#14633F] dark:text-[#DCF5E8]">
                        ¡Asignación lista para {lastAssignmentSummary.buyerName}!
                      </p>
                      <p className="text-sm text-[#1F2937] dark:text-[#FFF7EE]">
                        Se asignaron <strong className="tabular-nums">{lastAssignmentSummary.codes.length}</strong> QR ({lastAssignmentSummary.codes.slice(0, 4).join(', ')}{lastAssignmentSummary.codes.length > 4 ? ` y ${lastAssignmentSummary.codes.length - 4} más` : ''}) ·{' '}
                        {lastAssignmentSummary.activatedNow
                          ? 'Ya están activos con ficha inicial.'
                          : 'Ya aparecen en su cuenta listos para que complete su ficha.'}
                      </p>
                      {lastAssignmentSummary.tempPassword && (
                        <p className="text-sm font-mono font-bold text-[#0B6E6B] dark:text-[#7CE3DD]">
                          Acceso nuevo comprador → Correo: {lastAssignmentSummary.buyerEmail} · Clave temporal: {lastAssignmentSummary.tempPassword}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setLastAssignmentSummary(null)}
                      aria-label="Cerrar resumen de asignación"
                      className="min-h-[48px] px-4 rounded-full bg-white/80 dark:bg-[#073C3A] text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] self-start lg:self-center cursor-pointer"
                    >
                      Entendido
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                  <div className="relative lg:col-span-5">
                    <Search
                      className="w-4 h-4 text-[#6B7280] dark:text-[#CBEAE7] absolute left-4 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      aria-label="Buscar códigos QR por código, lote, persona, mascota o titular"
                      value={braceletSearch}
                      onChange={(e) => setBraceletSearch(e.target.value)}
                      placeholder="Buscar por código QR, lote, persona, mascota o titular..."
                      className="tq-input pl-11"
                    />
                  </div>
                  <select
                    value={braceletBatchFilter}
                    onChange={(e) => setBraceletBatchFilter(e.target.value)}
                    aria-label="Filtrar pulseras por lote"
                    className="tq-input lg:col-span-4"
                  >
                    <option value="todos" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                      Todos los lotes ({data.bracelets.length})
                    </option>
                    {availableBatchNames.map((name) => {
                      const freeCount = freePoolCountByBatch.get(name) || 0;
                      return (
                        <option
                          key={name}
                          value={name}
                          className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]"
                        >
                          {name} ({freeCount} libres)
                        </option>
                      );
                    })}
                  </select>
                  <select
                    value={braceletStatusFilter}
                    onChange={(e) =>
                      setBraceletStatusFilter(e.target.value as typeof braceletStatusFilter)
                    }
                    aria-label="Filtrar pulseras por estado"
                    className="tq-input lg:col-span-3"
                  >
                    <option value="todas" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                      Todos los estados
                    </option>
                    <option value="sin_activar" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                      Sin activar (listos)
                    </option>
                    <option value="activa" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                      Activas
                    </option>
                    <option value="desactivada" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                      Desactivadas / bloqueadas
                    </option>
                    <option value="perdida" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                      Reemplazadas por pérdida
                    </option>
                    <option value="modo_perdido" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                      En modo perdido
                    </option>
                  </select>
                </div>

                {/* Barra de selección rápida y asignación por compra (1 o varios QR) */}
                <div className="rounded-[20px] bg-[#DDF3F1]/75 dark:bg-[#094644] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-[#0B6E6B] dark:text-[#7CE3DD] flex items-center gap-1.5 mr-1">
                      <CheckSquare className="w-4 h-4" aria-hidden="true" />
                      {selectedBraceletIds.length > 0
                        ? `${selectedBraceletIds.length} QR seleccionado(s)`
                        : 'Selección rápida:'}
                    </span>
                    <button
                      type="button"
                      onClick={() => selectFreeFromVisible(1)}
                      className="min-h-[48px] px-3.5 rounded-full bg-white dark:bg-[#0B524F] border border-[#0B6E6B]/25 dark:border-[#DDF3F1]/25 text-xs font-bold text-[#0B6E6B] dark:text-[#FFF7EE] cursor-pointer hover:bg-[#0B6E6B] hover:text-white transition-colors"
                    >
                      1 libre
                    </button>
                    <button
                      type="button"
                      onClick={() => selectFreeFromVisible(3)}
                      className="min-h-[48px] px-3.5 rounded-full bg-white dark:bg-[#0B524F] border border-[#0B6E6B]/25 dark:border-[#DDF3F1]/25 text-xs font-bold text-[#0B6E6B] dark:text-[#FFF7EE] cursor-pointer hover:bg-[#0B6E6B] hover:text-white transition-colors"
                    >
                      3 libres
                    </button>
                    <button
                      type="button"
                      onClick={() => selectFreeFromVisible(5)}
                      className="min-h-[48px] px-3.5 rounded-full bg-white dark:bg-[#0B524F] border border-[#0B6E6B]/25 dark:border-[#DDF3F1]/25 text-xs font-bold text-[#0B6E6B] dark:text-[#FFF7EE] cursor-pointer hover:bg-[#0B6E6B] hover:text-white transition-colors"
                    >
                      5 libres
                    </button>
                    {selectedBraceletIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedBraceletIds([])}
                        className="min-h-[48px] px-3.5 rounded-full text-xs font-bold text-[#A3222D] dark:text-[#FDE4E6] hover:underline cursor-pointer"
                      >
                        Limpiar
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {selectedBraceletIds.length > 0 ? (
                      <Button
                        variant="coral"
                        onClick={() => openBulkAssignModal({ mode: 'selected' })}
                      >
                        <UserPlus className="w-4 h-4" aria-hidden="true" />
                        Asignar {selectedBraceletIds.length} QR a comprador
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        onClick={() => openBulkAssignModal({ mode: 'batch_pool' })}
                      >
                        <UserPlus className="w-4 h-4" aria-hidden="true" />
                        Asignar desde lote a comprador
                      </Button>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#DDF3F1] dark:border-[#DDF3F1]/20 text-sm font-bold text-[#6B7280] dark:text-[#CBEAE7]">
                        <th className="py-3 pr-2 w-10">
                          <span className="sr-only">Seleccionar</span>
                        </th>
                        <th className="py-3 pr-4">Código QR / Lote</th>
                        <th className="py-3 px-3">Persona o mascota / Propietario</th>
                        <th className="py-3 px-3">Estado</th>
                        <th className="py-3 px-3">Escaneos</th>
                        <th className="py-3 pl-3 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DDF3F1] dark:divide-[#DDF3F1]/15 text-sm">
                      {filteredBracelets.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-[#6B7280] dark:text-[#CBEAE7]">
                            No hay pulseras ni plaquitas con ese filtro.
                          </td>
                        </tr>
                      ) : (
                        filteredBracelets.map((b) => {
                          const isBlocked = b.estado === 'desactivada' || b.estado === 'perdida';
                          const isSelected = selectedBraceletIds.includes(b.id);
                          const isReservedPending = b.estado === 'sin_activar' && Boolean(b.ownerId);
                          return (
                            <tr
                              key={b.id}
                              className={`hover:bg-[#FFF7EE]/60 dark:hover:bg-[#094644]/60 ${
                                isSelected ? 'bg-[#DDF3F1]/50 dark:bg-[#116A67]/40' : ''
                              }`}
                            >
                              <td className="py-3.5 pr-2">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleSelectBracelet(b.id)}
                                  aria-label={`Seleccionar QR ${b.codigoPublico}`}
                                  className="w-5 h-5 accent-[#0B6E6B] dark:accent-[#FF7A59] rounded cursor-pointer"
                                />
                              </td>
                              <td className="py-3.5 pr-4">
                                <div className="flex items-center gap-1.5">
                                  <p className="font-mono font-bold text-[#1F2937] dark:text-[#FFF7EE]">
                                    {b.codigoPublico}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => handleCopyPublicLink(b.codigoPublico)}
                                    aria-label={`Copiar enlace público de ${b.codigoPublico}`}
                                    className="min-h-[36px] min-w-[36px] rounded-full text-[#0B6E6B] dark:text-[#7CE3DD] hover:bg-[#DDF3F1] dark:hover:bg-[#116A67] inline-flex items-center justify-center cursor-pointer"
                                  >
                                    {copiedCode === b.codigoPublico ? (
                                      <Check className="w-4 h-4" aria-hidden="true" />
                                    ) : (
                                      <Copy className="w-4 h-4" aria-hidden="true" />
                                    )}
                                  </button>
                                </div>
                                <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7]">{b.lote}</p>
                              </td>
                              <td className="py-3.5 px-3">
                                <p className="font-bold text-[#1F2937] dark:text-[#FFF7EE]">
                                  {b.personaNombre || (isReservedPending ? 'Pendiente por completar ficha' : 'Disponible en inventario')}
                                  {b.tipoPerfil === 'mascota' && b.personaNombre && (
                                    <span className="text-xs font-semibold text-[#0B6E6B] dark:text-[#7CE3DD]">
                                      {' '}· Mascota
                                    </span>
                                  )}
                                </p>
                                <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7]">
                                  {b.ownerNombre ? `${b.ownerNombre} (${b.ownerCorreo})` : 'Sin asignar aún'}
                                </p>
                              </td>
                              <td className="py-3.5 px-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {b.estado === 'activa' ? (
                                    <StatusChip
                                      variant="activa"
                                      icon={<ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />}
                                    >
                                      Activa
                                    </StatusChip>
                                  ) : b.estado === 'sin_activar' ? (
                                    <StatusChip
                                      variant={isReservedPending ? 'aviso' : 'sin_activar'}
                                      icon={<QrCode className="w-3.5 h-3.5" aria-hidden="true" />}
                                    >
                                      {isReservedPending ? 'Asignado · Sin ficha' : 'Sin activar'}
                                    </StatusChip>
                                  ) : (
                                    <StatusChip
                                      variant="desactivada"
                                      icon={<ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />}
                                    >
                                      {b.estado === 'perdida' ? 'Perdida' : 'Desactivada'}
                                    </StatusChip>
                                  )}
                                  {b.modoPerdido && b.estado === 'activa' && (
                                    <StatusChip
                                      variant="modo_perdido"
                                      icon={<AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />}
                                    >
                                      Modo perdido
                                    </StatusChip>
                                  )}
                                </div>
                              </td>
                              <td className="py-3.5 px-3 tabular-nums font-bold text-[#1F2937] dark:text-[#FFF7EE]">
                                {b.totalEscaneos}
                              </td>
                              <td className="py-3.5 pl-3">
                                <div className="flex flex-wrap items-center justify-end gap-2">
                                  {b.estado !== 'sin_activar' && (
                                    <button
                                      type="button"
                                      onClick={() => handleToggleBraceletBlock(b)}
                                      className={`min-h-[48px] px-4 rounded-full text-sm font-bold cursor-pointer transition-colors ${
                                        isBlocked
                                          ? 'bg-[#0B6E6B] hover:bg-[#095C5A] text-white dark:bg-[#DDF3F1] dark:text-[#073C3A]'
                                          : 'bg-[#B42331] hover:bg-[#961B27] text-white'
                                      }`}
                                    >
                                      {isBlocked ? 'Desbloquear' : 'Bloquear'}
                                    </button>
                                  )}
                                  {b.estado === 'sin_activar' && !b.ownerId ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openBulkAssignModal({ mode: 'selected', braceletIds: [b.id] })
                                      }
                                      className="min-h-[48px] px-4 rounded-full bg-[#FF7A59] hover:bg-[#FF6944] text-sm font-extrabold text-[#1F2937] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                    >
                                      <UserPlus className="w-4 h-4" aria-hidden="true" />
                                      Asignar
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setReassignTarget(b);
                                        setReassignOwnerId(b.ownerId || '');
                                      }}
                                      className="min-h-[48px] px-4 rounded-full bg-white dark:bg-transparent border-2 border-[#0B6E6B] dark:border-[#DDF3F1] text-sm font-bold text-[#0B6E6B] dark:text-[#FFF7EE] inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#DDF3F1] dark:hover:bg-[#116A67]"
                                    >
                                      <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                                      Reasignar
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => onOpenPublicProfile(b.codigoPublico)}
                                    aria-label={`Abrir ficha pública de ${b.codigoPublico}`}
                                    className="min-h-[48px] min-w-[48px] rounded-full bg-[#DDF3F1] dark:bg-[#116A67] text-[#0B6E6B] dark:text-[#FFF7EE] hover:bg-[#0B6E6B] hover:text-white dark:hover:bg-[#DDF3F1] dark:hover:text-[#073C3A] inline-flex items-center justify-center transition-colors cursor-pointer"
                                  >
                                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* SECCIÓN 4: GENERADOR DE LOTES DE QR (PDF y CSV) */}
            {section === 'lotes' && (
              <div className="space-y-6">
                <section className="tq-card p-6 sm:p-8 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                        Generar lote de códigos QR listos
                      </h2>
                      <p className="text-sm sm:text-base text-[#6B7280] dark:text-[#CBEAE7] mt-1">
                        Crea hasta 200 códigos aleatorios únicos de 16 caracteres listos para imprimir y asignar luego cuando alguien te compre una o varias pulseras.
                      </p>
                    </div>
                    <Button
                      variant="coral"
                      size="lg"
                      onClick={handleQuickCreate100}
                      disabled={creatingBatch}
                      className="shrink-0"
                    >
                      <QrCode className="w-4 h-4" aria-hidden="true" />
                      {creatingBatch ? 'Creando...' : 'Crear 100 QR listos ahora'}
                    </Button>
                  </div>

                  <form onSubmit={handleCreateBatch} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                    <div className="md:col-span-6">
                      <label htmlFor="batch-name" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                        Nombre del lote *
                      </label>
                      <input
                        id="batch-name"
                        type="text"
                        value={batchName}
                        onChange={(e) => setBatchName(e.target.value)}
                        placeholder="Ej. Stock 100 QR Diciembre 2026"
                        className="tq-input"
                      />
                    </div>

                    <div className="md:col-span-3">
                      <label htmlFor="batch-qty" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                        Cantidad (1 a 200) *
                      </label>
                      <input
                        id="batch-qty"
                        type="number"
                        min={1}
                        max={200}
                        value={batchCount}
                        onChange={(e) => setBatchCount(e.target.value)}
                        className="tq-input tabular-nums"
                      />
                    </div>

                    <div className="md:col-span-3">
                      <Button type="submit" variant="primary" size="lg" fullWidth disabled={creatingBatch}>
                        {creatingBatch ? 'Generando...' : 'Generar lote'}
                      </Button>
                    </div>
                  </form>

                  <div className="flex flex-wrap items-center gap-2 text-sm text-[#6B7280] dark:text-[#CBEAE7]">
                    <span className="font-semibold">Cantidades rápidas:</span>
                    {[10, 25, 50, 100, 200].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setBatchCount(String(n))}
                        className={`min-h-[48px] px-4 rounded-full font-bold transition-colors cursor-pointer tabular-nums ${
                          batchCount === String(n)
                            ? 'bg-[#0B6E6B] text-white dark:bg-[#FF7A59] dark:text-[#1F2937]'
                            : 'bg-[#DDF3F1] dark:bg-[#116A67] text-[#0B6E6B] dark:text-[#FFF7EE] hover:bg-[#0B6E6B] hover:text-white dark:hover:bg-[#DDF3F1] dark:hover:text-[#073C3A]'
                        }`}
                      >
                        {n} QR
                      </button>
                    ))}
                  </div>

                  {lastCreatedBatch && (
                    <div className="rounded-[20px] bg-[#DCF5E8] dark:bg-[#114D3A] border border-transparent dark:border-[#7CE3DD]/30 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div>
                        <p className="font-extrabold text-[#14633F] dark:text-[#DCF5E8]">
                          Lote listo: {lastCreatedBatch.batch.nombre}
                        </p>
                        <p className="text-sm text-[#1F2937] dark:text-[#FFF7EE] tabular-nums">
                          {lastCreatedBatch.bracelets.length} QR únicos listos para imprimir o asignar a compradores:
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2.5 shrink-0">
                        <Button
                          variant="coral"
                          onClick={() => {
                            setBraceletBatchFilter(lastCreatedBatch.batch.nombre);
                            setBraceletStatusFilter('sin_activar');
                            selectSection('pulseras');
                          }}
                        >
                          <UserPlus className="w-4 h-4" aria-hidden="true" />
                          Ver y asignar QR
                        </Button>
                        <Button
                          variant="primary"
                          onClick={() =>
                            downloadBatchPdf(lastCreatedBatch.batch.nombre, lastCreatedBatch.bracelets)
                          }
                        >
                          <Download className="w-4 h-4" aria-hidden="true" />
                          PDF
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() =>
                            downloadBatchCsv(lastCreatedBatch.batch.nombre, lastCreatedBatch.bracelets)
                          }
                        >
                          <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                          CSV
                        </Button>
                      </div>
                    </div>
                  )}
                </section>

                {/* Historial de lotes */}
                <section className="tq-card p-6 sm:p-8 space-y-4">
                  <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                    Lotes generados ({data.batches.length})
                  </h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#DDF3F1] dark:border-[#DDF3F1]/20 text-sm font-bold text-[#6B7280] dark:text-[#CBEAE7]">
                          <th className="py-3 pr-4">Nombre del lote</th>
                          <th className="py-3 px-3">Fecha</th>
                          <th className="py-3 px-3">Total QR</th>
                          <th className="py-3 px-3">Libres / Sin activar</th>
                          <th className="py-3 pl-3 text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DDF3F1] dark:divide-[#DDF3F1]/15 text-sm">
                        {data.batches.map((b) => {
                          const freeInBatch = freePoolCountByBatch.get(b.nombre) || 0;
                          return (
                            <tr key={b.id}>
                              <td className="py-3.5 pr-4 font-bold text-[#1F2937] dark:text-[#FFF7EE]">{b.nombre}</td>
                              <td className="py-3.5 px-3 tabular-nums text-[#6B7280] dark:text-[#CBEAE7]">
                                {new Date(b.fecha).toLocaleDateString('es-CO')}
                              </td>
                              <td className="py-3.5 px-3 tabular-nums font-bold text-[#1F2937] dark:text-[#FFF7EE]">
                                {b.creadasEnLote}
                              </td>
                              <td className="py-3.5 px-3 tabular-nums text-[#6B7280] dark:text-[#CBEAE7]">
                                <strong className="text-[#0B6E6B] dark:text-[#7CE3DD]">{freeInBatch}</strong> libres · {b.sinActivarEnLote} sin activar
                              </td>
                              <td className="py-3.5 pl-3 text-right">
                                <div className="inline-flex flex-wrap items-center justify-end gap-2">
                                  {freeInBatch > 0 && (
                                    <Button
                                      variant="coral"
                                      onClick={() =>
                                        openBulkAssignModal({
                                          mode: 'batch_pool',
                                          batchName: b.nombre,
                                        })
                                      }
                                    >
                                      <UserPlus className="w-4 h-4" aria-hidden="true" />
                                      Asignar
                                    </Button>
                                  )}
                                  <Button
                                    variant="primary"
                                    onClick={() => handleExportExistingBatch(b.id, 'pdf')}
                                    disabled={exportingId === `${b.id}_pdf`}
                                  >
                                    {exportingId === `${b.id}_pdf` ? 'Generando...' : 'PDF'}
                                  </Button>
                                  <Button
                                    variant="secondary"
                                    onClick={() => handleExportExistingBatch(b.id, 'csv')}
                                    disabled={exportingId === `${b.id}_csv`}
                                  >
                                    CSV
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {/* SECCIÓN 5: REGISTRO DE AUDITORÍA */}
            {section === 'auditoria' && (
              <section className="tq-card p-6 sm:p-8 space-y-4">
                <div>
                  <h2 className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                    Registro de auditoría ({data.auditLogs.length})
                  </h2>
                  <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7]">
                    Toda acción ejecutada por el Administrador Maestro queda registrada con fecha y detalle.
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#DDF3F1] dark:border-[#DDF3F1]/20 text-sm font-bold text-[#6B7280] dark:text-[#CBEAE7]">
                        <th className="py-3 pr-4">Fecha y hora</th>
                        <th className="py-3 px-3">Acción</th>
                        <th className="py-3 px-3">Entidad</th>
                        <th className="py-3 pl-3">Detalle</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DDF3F1] dark:divide-[#DDF3F1]/15 text-sm">
                      {data.auditLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="py-3.5 pr-4 tabular-nums text-[#6B7280] dark:text-[#CBEAE7] whitespace-nowrap">
                            {new Date(log.fecha).toLocaleString('es-CO', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })}
                          </td>
                          <td className="py-3.5 px-3 font-bold text-[#0B6E6B] dark:text-[#7CE3DD] whitespace-nowrap">
                            {log.accion}
                          </td>
                          <td className="py-3.5 px-3 font-mono text-sm text-[#6B7280] dark:text-[#CBEAE7]">
                            {log.entidad}
                          </td>
                          <td className="py-3.5 pl-3 text-[#1F2937] dark:text-[#FFF7EE]">{log.detalle}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {/* Modal para reasignar pulsera */}
      {reassignTarget && data && (
        <div
          className="fixed inset-0 z-50 bg-[#042423]/70 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-reasignar"
        >
          <form
            onSubmit={handleConfirmReassign}
            className="bg-white dark:bg-[#0B524F] dark:text-[#FFF7EE] rounded-[24px] max-w-md w-full p-6 sm:p-8 shadow-xl space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="titulo-reasignar" className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                  Reasignar QR
                </h2>
                <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7] mt-0.5">
                  Verifica el código y la imagen QR antes de cambiar su titular.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReassignTarget(null)}
                aria-label="Cerrar"
                className="min-h-[48px] min-w-[48px] rounded-full flex items-center justify-center text-[#1F2937] dark:text-[#FFF7EE] hover:bg-[#DDF3F1] dark:hover:bg-[#116A67] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-[16px] bg-[#FFF7EE] dark:bg-[#094644] p-4 flex items-center gap-4 border border-[#0B6E6B]/15 dark:border-[#DDF3F1]/15">
              <AssignedQrPreview
                codigoPublico={reassignTarget.codigoPublico}
                personName={reassignTarget.personaNombre || reassignTarget.codigoPublico}
                sizeClass="w-24 h-24"
              />
              <div className="min-w-0 flex-1 space-y-1 text-sm">
                <p className="font-mono font-extrabold text-[#1F2937] dark:text-[#FFF7EE] break-all">
                  QR: {reassignTarget.codigoPublico}
                </p>
                <p className="font-mono text-xs text-[#0B6E6B] dark:text-[#7CE3DD] break-all">
                  ID: {reassignTarget.id}
                </p>
                <p className="text-xs text-[#6B7280] dark:text-[#CBEAE7] truncate">
                  Lote: {reassignTarget.lote}
                </p>
                {reassignTarget.personaNombre && (
                  <p className="text-xs font-bold text-[#1F2937] dark:text-[#FFF7EE] truncate">
                    Ficha: {reassignTarget.personaNombre}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="reassign-select" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                Nuevo propietario familiar
              </label>
              <select
                id="reassign-select"
                value={reassignOwnerId}
                onChange={(e) => setReassignOwnerId(e.target.value)}
                className="tq-input"
              >
                <option value="" className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]">
                  Sin propietario asignado
                </option>
                {data.users.map((u) => (
                  <option
                    key={u.id}
                    value={u.id}
                    className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]"
                  >
                    {u.nombre} ({u.correo})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-3">
              <Button type="submit" variant="primary" fullWidth>
                Confirmar reasignación
              </Button>
              <Button type="button" variant="secondary" onClick={() => setReassignTarget(null)}>
                Cancelar
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Modal para asignar 1 o varios QR listos a un comprador */}
      {bulkModalOpen && data && (
        <div
          className="fixed inset-0 z-50 bg-[#042423]/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-asignar-comprador"
        >
          <form
            onSubmit={handleConfirmBulkAssign}
            className="bg-white dark:bg-[#0B524F] dark:text-[#FFF7EE] rounded-[24px] max-w-xl w-full p-6 sm:p-8 shadow-xl space-y-5 my-8"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="titulo-asignar-comprador" className="text-xl font-extrabold text-[#1F2937] dark:text-[#FFF7EE]">
                  Asignar QR listo(s) a comprador
                </h2>
                <p className="text-sm text-[#6B7280] dark:text-[#CBEAE7] mt-0.5">
                  Entrega 1 o varias pulseras o plaquitas a un cliente para que queden asociadas a su cuenta.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                aria-label="Cerrar"
                className="min-h-[48px] min-w-[48px] rounded-full flex items-center justify-center text-[#1F2937] dark:text-[#FFF7EE] hover:bg-[#DDF3F1] dark:hover:bg-[#116A67] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Origen de los QR + Previsualización con ID */}
            {bulkSourceMode === 'selected' ? (
              <div className="rounded-[16px] bg-[#DDF3F1]/75 dark:bg-[#094644] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-extrabold text-[#0B6E6B] dark:text-[#7CE3DD] tabular-nums">
                    {selectedBraceletsList.length === 1
                      ? 'QR que vas a asignar'
                      : `${selectedBraceletsList.length} códigos QR que vas a asignar`}
                  </p>
                  <button
                    type="button"
                    onClick={() => setBulkSourceMode('batch_pool')}
                    className="text-xs font-bold text-[#0B6E6B] dark:text-[#7CE3DD] underline cursor-pointer"
                  >
                    Cambiar a asignar por lote
                  </button>
                </div>

                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                  {selectedBraceletsList.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-[14px] bg-white dark:bg-[#073C3A] p-3 flex items-center gap-3.5 border border-[#0B6E6B]/15 dark:border-[#DDF3F1]/15"
                    >
                      <AssignedQrPreview
                        codigoPublico={item.codigoPublico}
                        personName={item.personaNombre || item.codigoPublico}
                        sizeClass={selectedBraceletsList.length === 1 ? 'w-24 h-24' : 'w-16 h-16'}
                      />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="font-mono font-extrabold text-sm text-[#1F2937] dark:text-[#FFF7EE] break-all">
                          QR: {item.codigoPublico}
                        </p>
                        <p className="font-mono text-xs text-[#0B6E6B] dark:text-[#7CE3DD] break-all">
                          ID: {item.id}
                        </p>
                        <p className="text-xs text-[#6B7280] dark:text-[#CBEAE7] truncate">
                          Lote: {item.lote}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-[16px] bg-[#DDF3F1]/75 dark:bg-[#094644] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-extrabold text-[#0B6E6B] dark:text-[#7CE3DD]">
                    Tomar QR libres de un lote
                  </p>
                  {selectedBraceletIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setBulkSourceMode('selected')}
                      className="text-xs font-bold text-[#0B6E6B] dark:text-[#7CE3DD] underline cursor-pointer"
                    >
                      Usar los {selectedBraceletIds.length} marcados
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="bulk-batch" className="block text-xs font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">
                      Lote origen *
                    </label>
                    <select
                      id="bulk-batch"
                      value={bulkBatchName}
                      onChange={(e) => setBulkBatchName(e.target.value)}
                      className="tq-input"
                    >
                      {availableBatchNames.map((name) => {
                        const free = freePoolCountByBatch.get(name) || 0;
                        return (
                          <option
                            key={name}
                            value={name}
                            className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]"
                          >
                            {name} ({free} disponibles)
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="bulk-qty" className="block text-xs font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">
                      Cuántos QR *
                    </label>
                    <input
                      id="bulk-qty"
                      type="number"
                      min={1}
                      max={Math.max(1, freePoolCountByBatch.get(bulkBatchName) || 200)}
                      value={bulkTakeCount}
                      onChange={(e) => setBulkTakeCount(e.target.value)}
                      className="tq-input tabular-nums"
                    />
                  </div>
                </div>

                {previewPoolBracelets.length > 0 ? (
                  <div className="space-y-2 pt-1">
                    <p className="text-xs font-bold text-[#0B6E6B] dark:text-[#7CE3DD] tabular-nums">
                      Vista previa ({previewPoolBracelets.length} QR que se asignarán):
                    </p>
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {previewPoolBracelets.slice(0, 12).map((item) => (
                        <div
                          key={item.id}
                          className="rounded-[14px] bg-white dark:bg-[#073C3A] p-2.5 flex items-center gap-3 border border-[#0B6E6B]/15 dark:border-[#DDF3F1]/15"
                        >
                          <AssignedQrPreview
                            codigoPublico={item.codigoPublico}
                            personName={item.codigoPublico}
                            sizeClass={previewPoolBracelets.length === 1 ? 'w-20 h-20' : 'w-14 h-14'}
                          />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="font-mono font-extrabold text-xs sm:text-sm text-[#1F2937] dark:text-[#FFF7EE] break-all">
                              QR: {item.codigoPublico}
                            </p>
                            <p className="font-mono text-xs text-[#0B6E6B] dark:text-[#7CE3DD] break-all">
                              ID: {item.id}
                            </p>
                          </div>
                        </div>
                      ))}
                      {previewPoolBracelets.length > 12 && (
                        <p className="text-xs font-semibold text-[#6B7280] dark:text-[#CBEAE7] text-center py-1 tabular-nums">
                          ... y {previewPoolBracelets.length - 12} código(s) QR adicionales de este lote.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs font-semibold text-[#A3222D] dark:text-[#FDE4E6]">
                    No hay suficientes códigos QR libres en este lote.
                  </p>
                )}
              </div>
            )}

            {/* Comprador destino */}
            <div className="space-y-3">
              <p className="text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE]">
                ¿A quién se los asignas?
              </p>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-[#DDF3F1] dark:bg-[#094644]">
                <button
                  type="button"
                  onClick={() => setBulkBuyerMode('existing')}
                  className={`min-h-[48px] px-4 rounded-full text-sm font-bold cursor-pointer transition-colors ${
                    bulkBuyerMode === 'existing'
                      ? 'bg-white dark:bg-[#0B524F] text-[#0B6E6B] dark:text-[#FFF7EE] shadow-sm'
                      : 'text-[#1F2937] dark:text-[#CBEAE7]'
                  }`}
                >
                  Cliente existente
                </button>
                <button
                  type="button"
                  onClick={() => setBulkBuyerMode('new')}
                  className={`min-h-[48px] px-4 rounded-full text-sm font-bold cursor-pointer transition-colors ${
                    bulkBuyerMode === 'new'
                      ? 'bg-white dark:bg-[#0B524F] text-[#0B6E6B] dark:text-[#FFF7EE] shadow-sm'
                      : 'text-[#1F2937] dark:text-[#CBEAE7]'
                  }`}
                >
                  Nuevo comprador
                </button>
              </div>

              {bulkBuyerMode === 'existing' ? (
                <div>
                  <label htmlFor="bulk-existing-user" className="block text-sm font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1.5">
                    Selecciona la cuenta familiar *
                  </label>
                  <select
                    id="bulk-existing-user"
                    value={bulkTargetUserId}
                    onChange={(e) => setBulkTargetUserId(e.target.value)}
                    className="tq-input"
                  >
                    {data.users.map((u) => (
                      <option
                        key={u.id}
                        value={u.id}
                        className="bg-white text-[#1F2937] dark:bg-[#0B524F] dark:text-[#FFF7EE]"
                      >
                        {u.nombre} ({u.correo})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="nb-name" className="block text-xs font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">
                      Nombre completo *
                    </label>
                    <input
                      id="nb-name"
                      type="text"
                      value={newBuyerNombre}
                      onChange={(e) => setNewBuyerNombre(e.target.value)}
                      placeholder="Ej. Juliana Pérez"
                      className="tq-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="nb-phone" className="block text-xs font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">
                      Celular (10 dígitos) *
                    </label>
                    <input
                      id="nb-phone"
                      type="tel"
                      value={newBuyerTelefono}
                      onChange={(e) => setNewBuyerTelefono(e.target.value)}
                      placeholder="+57 311 555 0102"
                      className="tq-input tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="nb-email" className="block text-xs font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">
                      Correo electrónico *
                    </label>
                    <input
                      id="nb-email"
                      type="email"
                      value={newBuyerCorreo}
                      onChange={(e) => setNewBuyerCorreo(e.target.value)}
                      placeholder="cliente@correo.com"
                      className="tq-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="nb-pass" className="block text-xs font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">
                      Clave temporal *
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        id="nb-pass"
                        type="text"
                        value={newBuyerPassword}
                        onChange={(e) => setNewBuyerPassword(e.target.value)}
                        className="tq-input font-mono flex-1 min-w-0"
                      />
                      <button
                        type="button"
                        onClick={() => setNewBuyerPassword(generateTempPassword(10))}
                        aria-label="Generar otra clave temporal"
                        className="min-h-[48px] min-w-[48px] rounded-[14px] bg-[#DDF3F1] dark:bg-[#116A67] text-[#0B6E6B] dark:text-[#FFF7EE] flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <KeyRound className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Opción de activación inmediata o diferida */}
            <div className="rounded-[16px] bg-[#FFF7EE] dark:bg-[#094644] p-4 space-y-3">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bulkActivateNow}
                  onChange={(e) => setBulkActivateNow(e.target.checked)}
                  className="mt-1 w-5 h-5 accent-[#0B6E6B] dark:accent-[#FF7A59] rounded"
                />
                <span className="text-sm">
                  <strong className="block text-[#1F2937] dark:text-[#FFF7EE]">
                    Activar ficha de una vez (opcional)
                  </strong>
                  <span className="text-[#6B7280] dark:text-[#CBEAE7]">
                    Si lo dejas desmarcado, el comprador verá los QR en su panel listos para llenar los datos de su familia o mascota.
                  </span>
                </span>
              </label>

              {bulkActivateNow && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#DDF3F1] dark:border-[#DDF3F1]/15">
                  <div>
                    <p className="text-xs font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">Tipo</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setBulkProfileType('persona')}
                        className={`min-h-[48px] px-2 rounded-[12px] border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                          bulkProfileType === 'persona'
                            ? 'border-[#0B6E6B] bg-[#DDF3F1] text-[#0B6E6B] dark:bg-[#116A67] dark:text-[#FFF7EE]'
                            : 'border-[#D1D5DB] dark:border-[#DDF3F1]/25 text-[#1F2937] dark:text-[#FFF7EE]'
                        }`}
                      >
                        <UserIcon className="w-3.5 h-3.5" aria-hidden="true" />
                        Persona
                      </button>
                      <button
                        type="button"
                        onClick={() => setBulkProfileType('mascota')}
                        className={`min-h-[48px] px-2 rounded-[12px] border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                          bulkProfileType === 'mascota'
                            ? 'border-[#0B6E6B] bg-[#DDF3F1] text-[#0B6E6B] dark:bg-[#116A67] dark:text-[#FFF7EE]'
                            : 'border-[#D1D5DB] dark:border-[#DDF3F1]/25 text-[#1F2937] dark:text-[#FFF7EE]'
                        }`}
                      >
                        <PawPrint className="w-3.5 h-3.5" aria-hidden="true" />
                        Mascota
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="bulk-base-name" className="block text-xs font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">
                      Nombre inicial (opcional)
                    </label>
                    <input
                      id="bulk-base-name"
                      type="text"
                      value={bulkBaseName}
                      onChange={(e) => setBulkBaseName(e.target.value)}
                      placeholder={bulkProfileType === 'mascota' ? 'Ej. Milo' : 'Ej. Familia López'}
                      className="tq-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="bulk-city" className="block text-xs font-bold text-[#1F2937] dark:text-[#FFF7EE] mb-1">
                      Ciudad
                    </label>
                    <input
                      id="bulk-city"
                      type="text"
                      value={bulkCity}
                      onChange={(e) => setBulkCity(e.target.value)}
                      className="tq-input"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Button type="submit" variant="coral" size="lg" fullWidth disabled={bulkSubmitting}>
                {bulkSubmitting ? 'Asignando...' : 'Confirmar asignación'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setBulkModalOpen(false)}>
                Cancelar
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Toasts en esquina inferior */}
      {actionMsg && (
        <Toast
          type="success"
          message={actionMsg}
          onClose={() => setActionMsg('')}
          className="bottom-6"
        />
      )}

      {error && (
        <Toast
          type="error"
          message={error}
          onClose={() => setError('')}
          className="bottom-6"
        />
      )}
    </div>
  );
};
