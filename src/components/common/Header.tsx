import React from 'react';
import { useApp } from '../../context/AppContext';
import {
  Search,
  Plus,
  Sparkles,
  Menu,
  ArrowLeft,
  Printer,
  Globe,
  Sun,
  Moon,
  ShieldAlert,
} from 'lucide-react';

interface HeaderProps {
  onToggleMobileMenu: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onToggleMobileMenu }) => {
  const {
    activePage,
    setActivePage,
    activeProject,
    setActiveProjectId,
    setIsNewProjectOpen,
    setIsAutoInputOpen,
    setIsSearchOpen,
    setIsExportOpen,
    setExportTargetProject,
    theme,
    toggleTheme,
    language,
    setLanguage,
    t,
    securitySession,
  } = useApp();

  const handleOpenExport = () => {
    setExportTargetProject(activeProject || null);
    setIsExportOpen(true);
  };

  const pageTitleMap: Record<string, string> = {
    dashboard: t('nav.dashboard'),
    projects: t('nav.projects'),
    characters: t('nav.characters'),
    progress: t('nav.progress'),
    settings: t('nav.settings'),
  };

  return (
    <header className="app-header no-print sticky top-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-5 lg:px-6 py-3 sm:py-3.5 bg-white/90 dark:bg-neutral-900/90 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-800">
      {/* Zone 1: Context Brand / Breadcrumb */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          onClick={onToggleMobileMenu}
          className="md:hidden p-1.5 -ml-1 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        {activePage === 'project-detail' && activeProject ? (
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => {
                setActiveProjectId(null);
                setActivePage('projects');
              }}
              className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors shrink-0"
              title={t('nav.backToProjects')}
              aria-label={t('nav.backToProjects')}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">{t('nav.projects')}</span>
            </button>
            <h1 className="text-sm sm:text-base font-semibold text-neutral-900 dark:text-neutral-100 truncate min-w-0">
              {activeProject.title}
            </h1>
          </div>
        ) : activePage !== 'dashboard' ? (
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => {
                setActiveProjectId(null);
                setActivePage('dashboard');
              }}
              className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors shrink-0"
              title={`${t('nav.dashboard')} (D)`}
              aria-label={t('nav.backToDashboard')}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">{t('nav.backToDashboard')}</span>
            </button>
            <h1 className="text-sm sm:text-base font-semibold text-neutral-900 dark:text-neutral-100 truncate min-w-0">
              {pageTitleMap[activePage] || activePage}
            </h1>
          </div>
        ) : (
          <h1 className="text-sm sm:text-base font-semibold text-neutral-900 dark:text-neutral-100 truncate">
            {t('nav.dashboard')}
          </h1>
        )}
      </div>

      {/* Zone 2: Search Bar / Affordance */}
      <div className="hidden lg:flex items-center max-w-xs w-full mx-2 xl:mx-4 shrink">
        <button
          onClick={() => setIsSearchOpen(true)}
          className="w-full flex items-center justify-between px-3 py-1.5 text-xs text-neutral-400 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200/70 dark:hover:bg-neutral-700/60 rounded-lg transition-colors border border-transparent focus:border-neutral-300"
          title={`${t('header.searchWorkspace')} (S)`}
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
            <span className="truncate">{t('header.searchWorkspace')}</span>
          </span>
          <kbd className="font-mono text-[10px] bg-white dark:bg-neutral-900 px-1.5 py-0.5 rounded border border-neutral-200 dark:border-neutral-700 text-neutral-500 shrink-0">
            S
          </kbd>
        </button>
      </div>

      {/* Zone 3: Primary Actions */}
      <div className="flex items-center gap-1 sm:gap-1.5 lg:gap-2 shrink-0">
        {/* Compact Search Icon Button (shown below lg) */}
        <button
          onClick={() => setIsSearchOpen(true)}
          className="lg:hidden p-2 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg"
          aria-label="Search"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* Theme Quick Switcher (Light / Dark) */}
        <button
          type="button"
          onClick={toggleTheme}
          className="p-2 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors"
          title={theme === 'light' ? t('nav.darkMode') : t('nav.lightMode')}
          aria-label={theme === 'light' ? t('nav.darkMode') : t('nav.lightMode')}
        >
          {theme === 'light' ? (
            <Moon className="w-4 h-4" />
          ) : (
            <Sun className="w-4 h-4 text-amber-400" />
          )}
        </button>

        {/* Language Switcher (EN / ID) */}
        <button
          type="button"
          onClick={() => setLanguage(language === 'en' ? 'id' : 'en')}
          className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-xs font-mono font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors"
          title={
            language === 'en'
              ? t('header.switchToId')
              : t('header.switchToEn')
          }
          aria-label={language === 'en' ? t('header.switchToId') : t('header.switchToEn')}
        >
          <Globe className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          <span>{language === 'en' ? 'EN' : 'ID'}</span>
        </button>

        {/* Print / Export */}
        <button
          onClick={handleOpenExport}
          className="p-2 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors"
          title={t('header.exportPrint')}
        >
          <Printer className="w-4 h-4" />
        </button>

        {/* Elevated Login Risk Shortcut */}
        {securitySession && securitySession.risk.riskLevel !== 'low' && (
          <button
            type="button"
            onClick={() => {
              setActiveProjectId(null);
              setActivePage('settings');
            }}
            className="p-2 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded-lg transition-colors"
            title={t('security.alertTitle')}
            aria-label={t('security.alertTitle')}
          >
            <ShieldAlert className="w-4 h-4" />
          </button>
        )}

        {/* Automatic Input Button */}
        <button
          onClick={() => setIsAutoInputOpen(true)}
          className="inline-flex items-center gap-1.5 p-2 lg:px-3 lg:py-1.5 text-xs font-medium text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200/80 dark:border-amber-800/60 rounded-lg transition-colors whitespace-nowrap"
          title={`${t('header.autoInput')} (A)`}
          aria-label={t('header.autoInput')}
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
          <span className="hidden lg:inline">{t('header.autoInput')}</span>
        </button>

        {/* New Project Button */}
        <button
          onClick={() => setIsNewProjectOpen(true)}
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 hover:bg-neutral-800 dark:hover:bg-neutral-200 rounded-lg shadow-xs transition-colors whitespace-nowrap"
          title={`${t('header.newProject')} (N)`}
          aria-label={t('header.newProject')}
        >
          <Plus className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">{t('header.newProject')}</span>
        </button>
      </div>
    </header>
  );
};
