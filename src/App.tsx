import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Footer } from './components/layout/Footer';
import { Navbar } from './components/layout/Navbar';
import type { BraceletColorChoice } from './components/modals/ActionModals';
import { OfflineBanner } from './components/pwa/OfflineBanner';
import { ScrollProgressBar } from './components/ui/ScrollReveal';
import { TquidoLoader } from './components/ui/TquidoLoader';
import { useTheme } from './hooks/useTheme';
import { subscribeSession } from './services/apiClient';
import { getCurrentUser, logoutUser } from './services/authService';
import { getNotificationsForUser } from './services/braceletService';
import {
  hasActiveDevicePushSubscription,
  sendLocalPushNotification,
  syncExistingPushSubscriptionIfGranted,
} from './services/notificationService';

const BuyBraceletModal = lazy(() =>
  import('./components/modals/ActionModals').then((m) => ({ default: m.BuyBraceletModal }))
);
const ActivateWizardPage = lazy(() =>
  import('./pages/ActivateWizardPage').then((m) => ({ default: m.ActivateWizardPage }))
);
const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const BraceletDetailPage = lazy(() =>
  import('./pages/BraceletDetailPage').then((m) => ({ default: m.BraceletDetailPage }))
);
const FamilyDashboardPage = lazy(() =>
  import('./pages/FamilyDashboardPage').then((m) => ({ default: m.FamilyDashboardPage }))
);
const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const LegalPage = lazy(() =>
  import('./pages/LegalPages').then((m) => ({ default: m.LegalPage }))
);
const MaestroDashboardPage = lazy(() =>
  import('./pages/MaestroDashboardPage').then((m) => ({ default: m.MaestroDashboardPage }))
);
const MaestroLoginPage = lazy(() =>
  import('./pages/MaestroLoginPage').then((m) => ({ default: m.MaestroLoginPage }))
);
const PublicBraceletPage = lazy(() =>
  import('./pages/PublicBraceletPage').then((m) => ({ default: m.PublicBraceletPage }))
);
const SettingsHelpPage = lazy(() =>
  import('./pages/SettingsHelpPage').then((m) => ({ default: m.SettingsHelpPage }))
);

const RouteLoadingFallback = () => <TquidoLoader />;

type AppRoute =
  | { view: 'landing' }
  | { view: 'public'; codigoPublico: string }
  | { view: 'auth'; mode: 'login' | 'register' }
  | { view: 'panel' }
  | { view: 'activar'; initialCode?: string | null }
  | { view: 'detalle'; braceletId: string }
  | { view: 'configuracion' }
  | { view: 'maestro' }
  | { view: 'privacidad' }
  | { view: 'terminos' };

function parseRouteFromPath(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean.startsWith('/p/')) {
    const codigo = decodeURIComponent(clean.slice(3));
    if (codigo) {
      return { view: 'public', codigoPublico: codigo };
    }
  }
  if (clean === '/ingresar') {
    return { view: 'auth', mode: 'login' };
  }
  if (clean === '/registro') {
    return { view: 'auth', mode: 'register' };
  }
  if (clean === '/panel') {
    return { view: 'panel' };
  }
  if (clean.startsWith('/panel/pulsera/')) {
    const braceletId = decodeURIComponent(clean.slice('/panel/pulsera/'.length));
    if (braceletId) {
      return { view: 'detalle', braceletId };
    }
  }
  if (clean === '/panel/configuracion') {
    return { view: 'configuracion' };
  }
  if (clean === '/activar') {
    return { view: 'activar' };
  }
  if (clean === '/maestro') {
    return { view: 'maestro' };
  }
  if (clean === '/privacidad') {
    return { view: 'privacidad' };
  }
  if (clean === '/terminos') {
    return { view: 'terminos' };
  }
  return { view: 'landing' };
}

export default function App() {
  const [, setSessionTick] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? parseRouteFromPath(window.location.pathname) : { view: 'landing' }
  );
  useTheme();
  const [buyModalOpen, setBuyModalOpen] = useState(false);
  const [selectedBuyColor, setSelectedBuyColor] = useState<BraceletColorChoice>('Turquesa');
  const [pendingActivationCode, setPendingActivationCode] = useState<string | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const openBuyWithColor = (color: BraceletColorChoice = 'Turquesa') => {
    setSelectedBuyColor(color);
    setBuyModalOpen(true);
  };

  useEffect(() => {
    const unsubscribe = subscribeSession(() => setSessionTick((t) => t + 1));
    return unsubscribe;
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(parseRouteFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    const pageTitles: Record<AppRoute['view'], string> = {
      landing: 'TQUiDO · Te cuido, aunque no esté contigo',
      public: 'Ficha pública · TQUiDO',
      auth:
        route.view === 'auth' && route.mode === 'register'
          ? 'Crear cuenta · TQUiDO'
          : 'Ingresar · TQUiDO',
      panel: 'Panel familiar · TQUiDO',
      activar: 'Activar pulsera · TQUiDO',
      detalle: 'Detalle de pulsera · TQUiDO',
      configuracion: 'Configuración y ayuda · TQUiDO',
      maestro: 'Panel maestro · TQUiDO',
      privacidad: 'Política de datos · TQUiDO',
      terminos: 'Términos y condiciones · TQUiDO',
    };
    document.title = pageTitles[route.view];
  }, [route]);

  const currentUser = getCurrentUser();
  const appNotifSigRef = useRef<{ userId: string; map: Map<string, string> } | null>(null);

  useEffect(() => {
    if (!currentUser || currentUser.rol !== 'familia') return;
    if (currentUser.notificationPreferences?.pushEnabled === false) return;
    void syncExistingPushSubscriptionIfGranted();
  }, [currentUser?.id, currentUser?.rol, currentUser?.notificationPreferences?.pushEnabled]);

  useEffect(() => {
    if (!currentUser || currentUser.rol !== 'familia') {
      setUnreadCount(0);
      appNotifSigRef.current = null;
      return;
    }
    let cancelled = false;
    const syncUnread = () => {
      getNotificationsForUser()
        .then((notifs) => {
          if (cancelled) return;
          setUnreadCount(notifs.filter((n) => !n.leida).length);

          const nextMap = new Map<string, string>();
          for (const n of notifs) {
            nextMap.set(
              n.id,
              `${n.ubicacionAproximada?.direccion || ''}|${n.ubicacionAproximada?.lat || ''}`
            );
          }

          if (appNotifSigRef.current && appNotifSigRef.current.userId === currentUser.id) {
            const incoming = notifs.find((n) => {
              if (n.leida) return false;
              const prevSig = appNotifSigRef.current!.map.get(n.id);
              const nextSig = nextMap.get(n.id) || '';
              return (
                prevSig === undefined ||
                (nextSig !== prevSig && Boolean(n.ubicacionAproximada?.direccion))
              );
            });
            if (incoming && currentUser.notificationPreferences?.pushEnabled !== false) {
              void hasActiveDevicePushSubscription().then((devicePushActive) => {
                if (cancelled || devicePushActive) return;
                const addr = incoming.ubicacionAproximada?.direccion;
                sendLocalPushNotification({
                  title: incoming.modoPerdido
                    ? `ALERTA MODO PERDIDO · ${incoming.profileName}`
                    : `Escaneo QR · ${incoming.profileName}`,
                  body: addr ? `Dirección detectada: ${addr}` : incoming.mensajeResumen,
                  tag: `tquido_scan_${incoming.braceletId}`,
                });
              });
            }
          }
          appNotifSigRef.current = { userId: currentUser.id, map: nextMap };
        })
        .catch(() => {
          if (!cancelled) setUnreadCount(0);
        });
    };
    syncUnread();
    const timer = window.setInterval(syncUnread, 8000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [currentUser, route]);

  const navigateTo = useCallback((nextRoute: AppRoute, sectionId?: string) => {
    let targetPath = '/';
    if (nextRoute.view === 'public') {
      targetPath = `/p/${encodeURIComponent(nextRoute.codigoPublico)}`;
    } else if (nextRoute.view === 'auth') {
      targetPath = nextRoute.mode === 'register' ? '/registro' : '/ingresar';
    } else if (nextRoute.view === 'panel') {
      targetPath = '/panel';
    } else if (nextRoute.view === 'detalle') {
      targetPath = `/panel/pulsera/${encodeURIComponent(nextRoute.braceletId)}`;
    } else if (nextRoute.view === 'configuracion') {
      targetPath = '/panel/configuracion';
    } else if (nextRoute.view === 'activar') {
      targetPath = '/activar';
    } else if (nextRoute.view === 'maestro') {
      targetPath = '/maestro';
    } else if (nextRoute.view === 'privacidad') {
      targetPath = '/privacidad';
    } else if (nextRoute.view === 'terminos') {
      targetPath = '/terminos';
    }

    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute(nextRoute);

    if (sectionId) {
      window.setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleStartActivationFromQR = () => {
    const user = getCurrentUser();
    if (user && user.rol === 'familia') {
      navigateTo({ view: 'panel' });
    } else {
      setPendingActivationCode(null);
      navigateTo({ view: 'auth', mode: 'login' });
    }
  };

  if (route.view === 'public') {
    return (
      <div className="min-h-screen flex flex-col bg-[#FFF7EE] dark:bg-[#073C3A]">
        <ScrollProgressBar />
        <OfflineBanner />
        <Suspense fallback={<RouteLoadingFallback />}>
          <PublicBraceletPage
            codigoPublico={route.codigoPublico}
            onBackHome={() => navigateTo({ view: 'landing' })}
            onStartActivation={handleStartActivationFromQR}
          />
        </Suspense>
      </div>
    );
  }

  if (route.view === 'maestro' && currentUser?.rol === 'maestro') {
    return (
      <div className="min-h-screen flex flex-col bg-[#FFF7EE] dark:bg-[#073C3A]">
        <OfflineBanner />
        <Suspense fallback={<RouteLoadingFallback />}>
          <MaestroDashboardPage
            user={currentUser}
            onLogout={() => {
              logoutUser();
              navigateTo({ view: 'landing' });
            }}
            onOpenPublicProfile={(codigo) => navigateTo({ view: 'public', codigoPublico: codigo })}
          />
        </Suspense>
      </div>
    );
  }

  const requiresFamilyAuth =
    route.view === 'panel' ||
    route.view === 'activar' ||
    route.view === 'detalle' ||
    route.view === 'configuracion';

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF7EE] dark:bg-[#073C3A] transition-colors">
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <ScrollProgressBar />
      <a
        href="#contenido-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-full focus:bg-[#0B6E6B] focus:text-white focus:font-bold"
      >
        Ir al contenido principal
      </a>

      <OfflineBanner />

      <Navbar
        currentUser={currentUser}
        unreadNotificationsCount={unreadCount}
        onNavigateHome={(sectionId) => navigateTo({ view: 'landing' }, sectionId)}
        onOpenBuyModal={() => openBuyWithColor('Turquesa')}
        onOpenLogin={() => navigateTo({ view: 'auth', mode: 'login' })}
        onOpenFamilyPanel={() =>
          navigateTo(currentUser?.rol === 'maestro' ? { view: 'maestro' } : { view: 'panel' })
        }
      />

      <div id="contenido-principal" className="flex-1">
        <Suspense fallback={<RouteLoadingFallback />}>
          {route.view === 'landing' && (
            <LandingPage
              onOpenBuyModal={(color) => openBuyWithColor(color)}
              onNavigatePrivacy={() => navigateTo({ view: 'privacidad' })}
            />
          )}

          {route.view === 'maestro' && (
            <MaestroLoginPage
              currentUser={currentUser}
              onSuccess={() => navigateTo({ view: 'maestro' })}
              onBackHome={() => navigateTo({ view: 'landing' })}
            />
          )}

          {(route.view === 'auth' ||
            (requiresFamilyAuth && (!currentUser || currentUser.rol !== 'familia'))) && (
            <AuthPage
              initialMode={route.view === 'auth' ? route.mode : 'login'}
              pendingActivationCode={pendingActivationCode}
              onSuccess={(user) => {
                if (user.rol === 'maestro') {
                  navigateTo({ view: 'maestro' });
                  return;
                }
                if (pendingActivationCode) {
                  const code = pendingActivationCode;
                  setPendingActivationCode(null);
                  navigateTo({ view: 'activar', initialCode: code });
                } else if (route.view === 'activar') {
                  navigateTo({ view: 'activar', initialCode: route.initialCode });
                } else {
                  navigateTo({ view: 'panel' });
                }
              }}
              onBackHome={() => {
                setPendingActivationCode(null);
                navigateTo({ view: 'landing' });
              }}
              onOpenPrivacy={() => navigateTo({ view: 'privacidad' })}
              onOpenMaestroLogin={() => navigateTo({ view: 'maestro' })}
            />
          )}

          {route.view === 'panel' && currentUser?.rol === 'familia' && (
            <FamilyDashboardPage
              user={currentUser}
              onAddBracelet={(initialCode) => navigateTo({ view: 'activar', initialCode })}
              onOpenDetail={(braceletId) => navigateTo({ view: 'detalle', braceletId })}
              onOpenPublicProfile={(codigo) => navigateTo({ view: 'public', codigoPublico: codigo })}
              onOpenSettings={() => navigateTo({ view: 'configuracion' })}
              onLogout={() => {
                logoutUser();
                navigateTo({ view: 'landing' });
              }}
            />
          )}

          {route.view === 'activar' && currentUser?.rol === 'familia' && (
            <ActivateWizardPage
              user={currentUser}
              initialCode={route.initialCode}
              onCancel={() => navigateTo({ view: 'panel' })}
              onActivated={(braceletId) => navigateTo({ view: 'detalle', braceletId })}
              onOpenPrivacy={() => navigateTo({ view: 'privacidad' })}
            />
          )}

          {route.view === 'detalle' && currentUser?.rol === 'familia' && (
            <BraceletDetailPage
              user={currentUser}
              braceletId={route.braceletId}
              onBackToPanel={() => navigateTo({ view: 'panel' })}
              onSelectBraceletId={(nextId) => navigateTo({ view: 'detalle', braceletId: nextId })}
              onOpenPublicProfile={(codigo) => navigateTo({ view: 'public', codigoPublico: codigo })}
            />
          )}

          {route.view === 'configuracion' && currentUser?.rol === 'familia' && (
            <SettingsHelpPage
              user={currentUser}
              onBack={() => navigateTo({ view: 'panel' })}
              onAccountDeleted={() => navigateTo({ view: 'landing' })}
            />
          )}

          {route.view === 'privacidad' && (
            <LegalPage mode="privacidad" onBack={() => navigateTo({ view: 'landing' })} />
          )}

          {route.view === 'terminos' && (
            <LegalPage mode="terminos" onBack={() => navigateTo({ view: 'landing' })} />
          )}
        </Suspense>
      </div>

      <Footer
        onNavigateHome={(sectionId) => navigateTo({ view: 'landing' }, sectionId)}
        onNavigatePrivacy={() => navigateTo({ view: 'privacidad' })}
        onNavigateTerms={() => navigateTo({ view: 'terminos' })}
        onOpenMaestro={() => navigateTo({ view: 'maestro' })}
      />

      {buyModalOpen && (
        <Suspense fallback={null}>
          <BuyBraceletModal
            open={buyModalOpen}
            initialColor={selectedBuyColor}
            onClose={() => setBuyModalOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
