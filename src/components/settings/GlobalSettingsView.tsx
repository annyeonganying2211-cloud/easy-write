import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { NumericInput } from '../common/NumericInput';
import {
  Settings,
  User,
  Sliders,
  Sun,
  Moon,
  Laptop,
  Keyboard,
  FileDown,
  Upload,
  Save,
  LogOut,
  ShieldCheck,
  Globe,
} from 'lucide-react';

export const GlobalSettingsView: React.FC = () => {
  const {
    firebaseUser,
    signOut,
    settings,
    updateSettings,
    themePreference,
    setThemePreference,
    resolvedTheme,
    language,
    setLanguage,
    t,
    exportWorkspaceData,
    importWorkspaceData,
    showToast,
  } = useApp();

  const [authorName, setAuthorName] = useState(settings.authorName);
  const [penName, setPenName] = useState(settings.penName);
  const [dailyGoal, setDailyGoal] = useState<number>(settings.dailyGoal);
  const [widgets, setWidgets] = useState(settings.dashboardWidgets);

  useEffect(() => {
    setAuthorName(settings.authorName);
    setPenName(settings.penName);
    setDailyGoal(settings.dailyGoal);
    setWidgets(settings.dashboardWidgets);
  }, [settings]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateSettings({
      authorName: authorName.trim(),
      penName: penName.trim(),
      dailyGoal: Number(dailyGoal) || 1000,
      dashboardWidgets: widgets,
    });
  };

  const handleToggleWidget = (widgetKey: keyof typeof widgets) => {
    const updated = { ...widgets, [widgetKey]: !widgets[widgetKey] };
    setWidgets(updated);
    updateSettings({ dashboardWidgets: updated });
  };

  const handleDownloadBackup = async () => {
    const jsonStr = exportWorkspaceData();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `easywrite-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(t('settings.backupExported'), 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const content = evt.target?.result as string;
      const success = await importWorkspaceData(content);
      if (success) {
        showToast(t('settings.backupRestored'), 'success');
      } else {
        showToast(t('settings.backupInvalid'), 'warning');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      {/* Settings Header */}
      <div className="p-5 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
        <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
          <Settings className="w-4 h-4 text-amber-600" />
          <span>{t('settings.title')}</span>
        </h2>
        <p className="text-xs text-neutral-500 mt-0.5">
          {t('settings.subtitle')}
        </p>
      </div>

      {/* Connected Firebase Account */}
      {firebaseUser && (
        <section className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4">
          <div className="flex items-center gap-2 border-b border-neutral-100 dark:border-neutral-800 pb-3">
            <ShieldCheck className="w-4 h-4 text-amber-600" />
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {t('settings.accountTitle')}
            </h3>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {firebaseUser.photoURL ? (
                <img
                  src={firebaseUser.photoURL}
                  alt={firebaseUser.displayName || 'Author'}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover border border-neutral-200 dark:border-neutral-700"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-amber-600 text-white flex items-center justify-center font-editorial font-bold text-sm">
                  {(firebaseUser.displayName || 'W').charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  {firebaseUser.displayName || 'Google Account'}
                </div>
                <div className="text-xs text-neutral-500">
                  {firebaseUser.email}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t('settings.signOut')}</span>
            </button>
          </div>
        </section>
      )}

      {/* Author Profile Form */}
      <form onSubmit={handleSaveProfile} className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-neutral-100 dark:border-neutral-800 pb-3">
          <User className="w-4 h-4 text-amber-600" />
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {t('settings.profileTitle')}
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
              {t('settings.authorName')}
            </label>
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder={language === 'id' ? 'cth. Aria Thorne' : 'e.g. Aria Thorne'}
              className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
              {t('settings.penName')}
            </label>
            <input
              type="text"
              value={penName}
              onChange={(e) => setPenName(e.target.value)}
              placeholder={language === 'id' ? 'cth. A. R. Thorne' : 'e.g. A. R. Thorne'}
              className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
            {t('settings.dailyGoal')}
          </label>
          <NumericInput
            value={dailyGoal}
            onValueChange={setDailyGoal}
            placeholder={language === 'id' ? 'cth. 1000' : 'e.g. 1000'}
            className="w-48 px-3 py-1.5 text-xs font-mono bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100"
          />
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800 transition-colors shadow-xs"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{t('settings.saveProfile')}</span>
          </button>
        </div>
      </form>

      {/* Language Selection */}
      <section className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-neutral-100 dark:border-neutral-800 pb-3">
          <Globe className="w-4 h-4 text-amber-600" />
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {t('settings.languageTitle')}
          </h3>
        </div>
        <p className="text-xs text-neutral-500">
          {t('settings.languageDesc')}
        </p>

        <div className="grid grid-cols-2 gap-3 max-w-sm">
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={`flex items-center justify-between p-3 rounded-lg border text-xs font-medium transition-all ${
              language === 'en'
                ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 shadow-xs font-semibold'
                : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400'
            }`}
          >
            <span>English</span>
            <span className="font-mono text-[10px] opacity-70">EN</span>
          </button>

          <button
            type="button"
            onClick={() => setLanguage('id')}
            className={`flex items-center justify-between p-3 rounded-lg border text-xs font-medium transition-all ${
              language === 'id'
                ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 shadow-xs font-semibold'
                : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400'
            }`}
          >
            <span>Bahasa Indonesia</span>
            <span className="font-mono text-[10px] opacity-70">ID</span>
          </button>
        </div>
      </section>

      {/* Theme Selection */}
      <section className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4">
        <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 border-b border-neutral-100 dark:border-neutral-800 pb-3">
          {t('settings.appearanceTitle')}
        </h3>
        <p className="text-xs text-neutral-500">
          {t('settings.appearanceDesc')}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg">
          <button
            type="button"
            onClick={() => setThemePreference('light')}
            aria-pressed={themePreference === 'light'}
            className={`flex items-center justify-center gap-2.5 p-3 rounded-lg border text-xs font-medium transition-all ${
              themePreference === 'light'
                ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 shadow-xs font-semibold'
                : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/60'
            }`}
          >
            <Sun className="w-4 h-4 text-amber-500 shrink-0" />
            <span>{t('settings.lightTheme')}</span>
          </button>

          <button
            type="button"
            onClick={() => setThemePreference('dark')}
            aria-pressed={themePreference === 'dark'}
            className={`flex items-center justify-center gap-2.5 p-3 rounded-lg border text-xs font-medium transition-all ${
              themePreference === 'dark'
                ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 shadow-xs font-semibold'
                : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/60'
            }`}
          >
            <Moon className="w-4 h-4 text-indigo-500 dark:text-indigo-400 shrink-0" />
            <span>{t('settings.darkTheme')}</span>
          </button>

          <button
            type="button"
            onClick={() => setThemePreference('system')}
            aria-pressed={themePreference === 'system'}
            title={`${t('settings.systemTheme')} (${resolvedTheme === 'dark' ? t('settings.darkTheme') : t('settings.lightTheme')})`}
            className={`flex items-center justify-center gap-2.5 p-3 rounded-lg border text-xs font-medium transition-all ${
              themePreference === 'system'
                ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 shadow-xs font-semibold'
                : 'border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-50 dark:hover:bg-neutral-800/60'
            }`}
          >
            <Laptop className="w-4 h-4 text-neutral-500 dark:text-neutral-400 shrink-0" />
            <span>{t('settings.systemTheme')}</span>
          </button>
        </div>
      </section>

      {/* Dashboard Widget Customization (Section 34) */}
      <section className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-neutral-100 dark:border-neutral-800 pb-3">
          <Sliders className="w-4 h-4 text-amber-600" />
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {t('settings.widgetsTitle')}
          </h3>
        </div>
        <p className="text-xs text-neutral-500">
          {t('settings.widgetsDesc')}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {[
            { key: 'stats', label: t('settings.widgetStats') },
            { key: 'streak', label: t('settings.widgetStreak') },
            { key: 'completeness', label: t('settings.widgetCompleteness') },
            { key: 'recentProjects', label: t('settings.widgetRecentProjects') },
            { key: 'recentActivity', label: t('settings.widgetRecentActivity') },
            { key: 'continueWriting', label: t('settings.widgetContinueWriting') },
          ].map(({ key, label }) => (
            <label
              key={key}
              className="flex items-center justify-between p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/20 cursor-pointer"
            >
              <span className="font-medium text-neutral-800 dark:text-neutral-200">{label}</span>
              <input
                type="checkbox"
                checked={widgets[key as keyof typeof widgets] ?? true}
                onChange={() => handleToggleWidget(key as keyof typeof widgets)}
                className="rounded text-amber-600"
              />
            </label>
          ))}
        </div>
      </section>

      {/* Keyboard Shortcuts Reference (Section 31) */}
      <section className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-neutral-100 dark:border-neutral-800 pb-3">
          <Keyboard className="w-4 h-4 text-amber-600" />
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {t('settings.shortcutsTitle')}
          </h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
          {[
            { key: 'N', desc: t('settings.shortcutNewProject') },
            { key: 'A', desc: t('settings.shortcutAutoInput') },
            { key: 'S', desc: t('settings.shortcutSearch') },
            { key: 'D', desc: t('settings.shortcutDashboard') },
            { key: 'Esc', desc: t('settings.shortcutEsc') },
          ].map(({ key, desc }) => (
            <div key={key} className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/30 flex items-center justify-between">
              <span className="text-neutral-600 dark:text-neutral-400">{desc}</span>
              <kbd className="px-2 py-0.5 rounded bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 font-mono text-[11px] font-semibold">
                {key}
              </kbd>
            </div>
          ))}
        </div>
      </section>

      {/* Backup & Data Privacy (Section 35 & 36) */}
      <section className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4">
        <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 border-b border-neutral-100 dark:border-neutral-800 pb-3">
          {t('settings.backupTitle')}
        </h3>
        <p className="text-xs text-neutral-500 leading-relaxed">
          {t('settings.backupDesc')}
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 rounded-lg hover:bg-neutral-800"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>{t('settings.exportJson')}</span>
          </button>
          <label className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 rounded-lg hover:bg-neutral-200 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>{t('settings.restoreJson')}</span>
            <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
          </label>
        </div>
      </section>
    </div>
  );
};
