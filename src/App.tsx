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
import { AuthGate } from './components/auth/AuthGate';
import { Feather } from 'lucide-react';

import { DashboardView } from './components/dashboard/DashboardView';
import { ProjectListView } from './components/projects/ProjectListView';
import { ProjectDetailView } from './components/project-detail/ProjectDetailView';
import { CharactersView } from './components/characters/CharactersView';
import { ActivityProgressView } from './components/activity/ActivityProgressView';
import { GlobalSettingsView } from './components/settings/GlobalSettingsView';

const MainLayout: React.FC = () => {
  const {
    firebaseUser,
    authReady,
    isDataLoading,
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
    language,
  } = useApp();

  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  // Global Keyboard Shortcuts (Section 31)
  useEffect(() => {
    if (!firebaseUser) return;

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
    firebaseUser,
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

  if (!authReady || (firebaseUser && isDataLoading)) {
    return (
      <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 flex flex-col items-center justify-center p-6 text-neutral-600 dark:text-neutral-400">
        <div className="w-10 h-10 rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 flex items-center justify-center shadow-sm mb-3 animate-pulse">
          <Feather className="w-5 h-5" />
        </div>
        <p className="text-xs font-medium tracking-wide">
          {!authReady
            ? language === 'id'
              ? 'Menghubungkan ke easywrite...'
              : 'Connecting to easywrite...'
            : language === 'id'
            ? 'Memuat proyek tersimpan Anda dari Firebase...'
            : 'Loading your saved projects from Firebase...'}
        </p>
      </div>
    );
  }

  if (!firebaseUser) {
    return <AuthGate />;
  }

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 flex flex-col md:flex-row antialiased selection:bg-amber-100 selection:text-amber-900 dark:selection:bg-amber-900/40 dark:selection:text-amber-200">
      {/* Sidebar navigation */}
      <Sidebar isMobileOpen={isMobileNavOpen} setIsMobileOpen={setIsMobileNavOpen} />

      {/* Main Content Area (hidden on print when ExportModal is open so only the formatted manuscript prints) */}
      <div className={`flex-1 flex flex-col min-w-0 ${isExportOpen ? 'no-print' : ''}`}>
        <Header onToggleMobileMenu={() => setIsMobileNavOpen(true)} />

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
