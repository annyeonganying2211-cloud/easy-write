import React, { useState, useEffect } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Sidebar } from './components/common/Sidebar';
import { Header } from './components/common/Header';
import { ToastContainer } from './components/common/ToastContainer';
import { GlobalSearchModal } from './components/common/GlobalSearchModal';
import { NewProjectModal } from './components/projects/NewProjectModal';
import { AutoInputModal } from './components/auto-input/AutoInputModal';
import { ExportModal } from './components/export/ExportModal';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { Feather, RefreshCw, ShieldAlert, X } from 'lucide-react';

import { DashboardView } from './components/dashboard/DashboardView';
import { ProjectListView } from './components/projects/ProjectListView';
import { ProjectDetailView } from './components/project-detail/ProjectDetailView';
import { CharactersView } from './components/characters/CharactersView';
import { ActivityProgressView } from './components/activity/ActivityProgressView';
import { GlobalSettingsView } from './components/settings/GlobalSettingsView';

const MainLayout: React.FC = () => {
  const {
    authUser,
    authReady,
    isDataLoading,
    bootstrapError,
    retryBootstrap,
    activePage,
    setActivePage,
    setActiveProjectId,
    setIsNewProjectOpen,
    setIsAutoInputOpen,
    setIsSearchOpen,
    setIsExportOpen,
    isNewProjectOpen,
    isAutoInputOpen,
    isSearchOpen,
    isExportOpen,
    securitySession,
    riskAlertDismissed,
    dismissRiskAlert,
    language,
    t,
  } = useApp();

  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  // Global Keyboard Shortcuts
  useEffect(() => {
    if (!authUser) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isSearchOpen) {
          e.preventDefault();
          setIsSearchOpen(false);
          return;
        }
        if (isAutoInputOpen) {
          e.preventDefault();
          setIsAutoInputOpen(false);
          return;
        }
        if (isExportOpen) {
          e.preventDefault();
          setIsExportOpen(false);
          return;
        }
        if (isNewProjectOpen) {
          e.preventDefault();
          setIsNewProjectOpen(false);
          return;
        }
        if (isMobileNavOpen) {
          e.preventDefault();
          setIsMobileNavOpen(false);
          return;
        }
      }

      const target = e.target as HTMLElement;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable
      ) {
        return;
      }

      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setIsSearchOpen(true);
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setIsNewProjectOpen(true);
      } else if (e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        setIsAutoInputOpen(true);
      } else if (e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        setActiveProjectId(null);
        setActivePage('dashboard');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    authUser,
    isSearchOpen,
    isAutoInputOpen,
    isExportOpen,
    isNewProjectOpen,
    isMobileNavOpen,
    setIsSearchOpen,
    setIsNewProjectOpen,
    setIsAutoInputOpen,
    setIsExportOpen,
    setActivePage,
    setActiveProjectId,
  ]);

  if (!authReady || (authUser && isDataLoading)) {
    return (
      <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 flex flex-col items-center justify-center p-6 text-neutral-600 dark:text-neutral-400">
        <div className="w-10 h-10 rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 flex items-center justify-center shadow-sm mb-3 animate-pulse">
          <Feather className="w-5 h-5" />
        </div>
        <p className="text-xs font-medium tracking-wide">
          {!authReady
            ? language === 'id'
              ? 'Menghubungkan ke ruang kerja easywrite...'
              : 'Connecting to easywrite workspace...'
            : language === 'id'
            ? 'Memuat ruang kerja Anda dari Cloudflare D1...'
            : 'Loading your workspace from Cloudflare D1...'}
        </p>
      </div>
    );
  }

  if (!authUser) {
    return (
      <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full p-6 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm space-y-4 text-center">
          <div className="w-10 h-10 rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 flex items-center justify-center mx-auto">
            <Feather className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
              {language === 'id'
                ? 'Tidak dapat memuat ruang kerja'
                : 'Unable to load workspace'}
            </h2>
            <p className="text-xs text-neutral-500 leading-relaxed">
              {bootstrapError ||
                (language === 'id'
                  ? 'Server backend EasyWrite belum merespons. Periksa koneksi Anda lalu coba lagi.'
                  : 'The EasyWrite backend server did not respond. Please check your connection and try again.')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void retryBootstrap()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 hover:opacity-90 transition-opacity"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{language === 'id' ? 'Coba Lagi' : 'Retry'}</span>
          </button>
        </div>
      </div>
    );
  }

  const showRiskBanner =
    Boolean(securitySession) &&
    securitySession!.risk.riskLevel !== 'low' &&
    !riskAlertDismissed;

  const formatRiskReasons = (reasons: string[]) => {
    const labels: Record<string, { en: string; id: string }> = {
      new_device: { en: 'New browser or device', id: 'Browser atau perangkat baru' },
      new_network: { en: 'New network address', id: 'Jaringan baru' },
      unverified_email: { en: 'Unverified email', id: 'Email belum terverifikasi' },
      many_active_sessions: { en: 'Multiple active sessions', id: 'Banyak sesi aktif' },
      rapid_sign_in_velocity: { en: 'Frequent recent sign-ins', id: 'Frekuensi login tinggi' },
    };
    return reasons
      .map((r) => (labels[r] ? labels[r][language] : r))
      .join(' · ');
  };

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 flex flex-col md:flex-row antialiased selection:bg-amber-100 selection:text-amber-900 dark:selection:bg-amber-900/40 dark:selection:text-amber-200">
      {/* Sidebar navigation */}
      <Sidebar isMobileOpen={isMobileNavOpen} setIsMobileOpen={setIsMobileNavOpen} />

      {/* Main Content Area */}
      <div className={`flex-1 flex flex-col min-w-0 ${isExportOpen ? 'no-print' : ''}`}>
        <Header onToggleMobileMenu={() => setIsMobileNavOpen(true)} />

        {showRiskBanner && securitySession && (
          <div className="no-print mx-4 sm:mx-6 lg:mx-8 mt-4 px-4 py-3 rounded-xl border border-amber-300/80 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs">
              <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
              <div>
                <div className="font-semibold">{t('security.alertTitle')}</div>
                <div className="text-amber-800 dark:text-amber-200/80 mt-0.5">
                  {formatRiskReasons(securitySession.risk.reasons)} ({securitySession.deviceLabel} ·{' '}
                  {securitySession.ipMasked})
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveProjectId(null);
                  setActivePage('settings');
                  dismissRiskAlert();
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-900 text-white dark:bg-amber-200 dark:text-amber-950 hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                {t('security.reviewSessions')}
              </button>
              <button
                type="button"
                onClick={dismissRiskAlert}
                className="p-1.5 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 rounded-lg transition-colors"
                aria-label={t('security.dismiss')}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
          {activePage === 'dashboard' && <DashboardView />}
          {activePage === 'projects' && <ProjectListView />}
          {activePage === 'project-detail' && <ProjectDetailView />}
          {activePage === 'characters' && <CharactersView />}
          {activePage === 'progress' && <ActivityProgressView />}
          {activePage === 'settings' && <GlobalSettingsView />}
        </main>
      </div>

      {/* Global Modals & Notifications */}
      <GlobalSearchModal />
      <NewProjectModal />
      <AutoInputModal />
      <ExportModal />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <MainLayout />
      </AppProvider>
    </ErrorBoundary>
  );
}
