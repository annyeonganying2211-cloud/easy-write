import React from 'react';
import { useApp } from '../../context/AppContext';
import {
  LayoutDashboard,
  BookOpen,
  Users,
  Flame,
  Settings as SettingsIcon,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  Feather,
  Sparkles,
  LogOut,
  X,
  Globe,
} from 'lucide-react';

interface SidebarProps {
  isMobileOpen: boolean;
  setIsMobileOpen: (val: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isMobileOpen, setIsMobileOpen }) => {
  const {
    authUser,
    signOut,
    activePage,
    setActivePage,
    setActiveProjectId,
    theme,
    toggleTheme,
    language,
    setLanguage,
    t,
    settings,
    updateSettings,
    setIsAutoInputOpen,
  } = useApp();

  const isCollapsed = settings.sidebarCollapsed;

  const toggleCollapse = () => {
    updateSettings({ sidebarCollapsed: !isCollapsed });
  };

  const navItems = [
    { id: 'dashboard', label: t('nav.dashboard'), icon: LayoutDashboard },
    { id: 'projects', label: t('nav.projects'), icon: BookOpen },
    { id: 'characters', label: t('nav.characters'), icon: Users },
    { id: 'progress', label: t('nav.progress'), icon: Flame },
    { id: 'settings', label: t('nav.settings'), icon: SettingsIcon },
  ] as const;

  const handleNavClick = (pageId: typeof navItems[number]['id']) => {
    setActivePage(pageId);
    if (pageId !== 'characters') {
      setActiveProjectId(null);
    }
    setIsMobileOpen(false);
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={() => setIsMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs md:hidden"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed md:sticky top-0 h-screen z-40 flex flex-col justify-between border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 transition-all duration-300 ease-in-out ${
          isCollapsed ? 'w-18' : 'w-64'
        } ${isMobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        {/* Top Branding Section */}
        <div>
          <div className="flex items-center justify-between px-5 py-5 border-b border-neutral-100 dark:border-neutral-800/60">
            <div
              onClick={() => { setActivePage('dashboard'); setActiveProjectId(null); setIsMobileOpen(false); }}
              className="flex items-center gap-2.5 cursor-pointer select-none group"
            >
              <div className="w-8 h-8 rounded-lg bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 flex items-center justify-center shadow-xs">
                <Feather className="w-4 h-4 transition-transform group-hover:scale-110" />
              </div>
              {!isCollapsed && (
                <div className="flex flex-col">
                  <span className="font-editorial text-xl font-bold tracking-tight text-neutral-900 dark:text-neutral-50 leading-none">
                    easywrite
                  </span>
                  <span className="text-[10px] font-sans text-neutral-400 dark:text-neutral-500 tracking-wider uppercase mt-0.5">
                    {t('brand.subtitle')}
                  </span>
                </div>
              )}
            </div>

            {/* Close button (Mobile Drawer) */}
            <button
              type="button"
              onClick={() => setIsMobileOpen(false)}
              className="md:hidden inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              aria-label={t('nav.close')}
            >
              <X className="w-4 h-4" />
              <span>{t('nav.close')}</span>
            </button>

            {/* Collapse toggle (Desktop) */}
            <button
              onClick={toggleCollapse}
              className="hidden md:flex p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              title={isCollapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar')}
            >
              {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {/* Quick Actions in Sidebar */}
          <div className="px-3 py-3">
            <button
              onClick={() => { setIsAutoInputOpen(true); setIsMobileOpen(false); }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 transition-all ${
                isCollapsed ? 'justify-center px-0' : ''
              }`}
              title={`${t('nav.quickAutoInput')} (A)`}
            >
              <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              {!isCollapsed && <span>{t('nav.quickAutoInput')}</span>}
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="px-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-lg transition-colors ${
                    isCollapsed ? 'justify-center px-0' : ''
                  } ${
                    isActive
                      ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 shadow-xs'
                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                  title={item.label}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!isCollapsed && <span>{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Section: Language, Theme, Profile & Sign Out */}
        <div className="p-3 border-t border-neutral-100 dark:border-neutral-800 space-y-1.5">
          {/* Language Switcher Button */}
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'id' : 'en')}
            className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-medium rounded-lg text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors ${
              isCollapsed ? 'justify-center px-0' : 'justify-between'
            }`}
            title={
              language === 'en'
                ? t('header.switchToId')
                : t('header.switchToEn')
            }
          >
            <span className="flex items-center gap-3">
              <Globe className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              {!isCollapsed && <span>{language === 'en' ? 'English' : 'Bahasa Indonesia'}</span>}
            </span>
            {!isCollapsed && (
              <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300">
                {language === 'en' ? 'EN' : 'ID'}
              </span>
            )}
          </button>

          {/* Theme Switcher Button */}
          <button
            onClick={toggleTheme}
            className={`w-full flex items-center gap-3 px-3 py-2 text-xs font-medium rounded-lg text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors ${
              isCollapsed ? 'justify-center px-0' : ''
            }`}
            title={theme === 'light' ? t('nav.darkMode') : t('nav.lightMode')}
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            {!isCollapsed && <span>{theme === 'light' ? t('nav.darkMode') : t('nav.lightMode')}</span>}
          </button>

          {/* Author Account Footer */}
          <div className="flex items-center justify-between gap-1 pt-0.5">
            <div
              onClick={() => { setActivePage('settings'); setActiveProjectId(null); setIsMobileOpen(false); }}
              className={`flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer transition-colors ${
                isCollapsed ? 'justify-center px-0' : ''
              }`}
              title={t('nav.settings')}
            >
              {authUser?.photoURL ? (
                <img
                  src={authUser.photoURL}
                  alt={authUser.displayName || 'Author'}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover shrink-0 border border-neutral-200 dark:border-neutral-700"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-amber-600 text-white flex items-center justify-center font-editorial font-bold text-xs shrink-0">
                  {(authUser?.displayName || settings.penName || 'W').charAt(0).toUpperCase()}
                </div>
              )}
              {!isCollapsed && (
                <div className="overflow-hidden">
                  <div className="text-xs font-medium text-neutral-900 dark:text-neutral-100 truncate">
                    {settings.penName || authUser?.displayName || settings.authorName}
                  </div>
                  <div className="text-[10px] text-neutral-400 truncate">
                    {authUser?.authMode === 'development'
                      ? `${settings.dailyGoal} ${t('nav.wordsPerDay')}`
                      : authUser?.email || `${settings.dailyGoal} ${t('nav.wordsPerDay')}`}
                  </div>
                </div>
              )}
            </div>

            {!isCollapsed && authUser && authUser.authMode !== 'development' && (
              <button
                onClick={signOut}
                className="p-2 text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors shrink-0"
                title={t('nav.signOut')}
                aria-label={t('nav.signOut')}
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
