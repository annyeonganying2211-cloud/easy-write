import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { NumericInput } from '../common/NumericInput';
import { ConfirmModal } from '../common/ConfirmModal';
import { BackupRestoreModal } from '../export/BackupRestoreModal';
import { downloadTextFile } from '../../utils/download';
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
  ShieldAlert,
  Globe,
  RotateCcw,
  RefreshCw,
  Database,
  Clock,
  Monitor,
  History,
  FileJson,
  SpellCheck,
  X,
} from 'lucide-react';

export const GlobalSettingsView: React.FC = () => {
  const {
    authUser,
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
    resetWorkspaceData,
    showToast,
    databaseInfo,
    securitySession,
    securityOverview,
    isLoadingSecurity,
    refreshSecurityOverview,
    revokeSession,
    revokeOtherSessions,
  } = useApp();

  const [authorName, setAuthorName] = useState(settings.authorName);
  const [penName, setPenName] = useState(settings.penName);
  const [dailyGoal, setDailyGoal] = useState<number>(settings.dailyGoal);
  const [widgets, setWidgets] = useState(settings.dashboardWidgets);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [isRevokeOthersOpen, setIsRevokeOthersOpen] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [restoreModalPayload, setRestoreModalPayload] = useState<{
    rawJson: string;
    fileName: string;
  } | null>(null);

  useEffect(() => {
    setAuthorName(settings.authorName);
    setPenName(settings.penName);
    setDailyGoal(settings.dailyGoal);
    setWidgets(settings.dashboardWidgets);
  }, [settings]);

  useEffect(() => {
    if (authUser) {
      void refreshSecurityOverview();
    }
  }, [authUser, refreshSecurityOverview]);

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
    void updateSettings({ dashboardWidgets: updated });
  };

  const handleIdleTimeoutChange = (minutes: number) => {
    void updateSettings({ idleTimeoutMinutes: minutes });
  };

  const handleDownloadBackup = async () => {
    const jsonStr = exportWorkspaceData();
    downloadTextFile(
      jsonStr,
      `easywrite-backup-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json;charset=utf-8'
    );
    showToast(t('settings.backupExported'), 'success');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = typeof evt.target?.result === 'string' ? evt.target.result : '';
      setRestoreModalPayload({ rawJson: content, fileName: file.name });
    };
    reader.onerror = () => {
      showToast(t('settings.backupInvalid'), 'warning');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmReset = async () => {
    setIsResetModalOpen(false);
    setIsResetting(true);
    try {
      await resetWorkspaceData();
    } finally {
      setIsResetting(false);
    }
  };

  const handleRevokeSingle = async (sessionId: string) => {
    setRevokingId(sessionId);
    try {
      await revokeSession(sessionId);
    } finally {
      setRevokingId(null);
    }
  };

  const handleConfirmRevokeOthers = async () => {
    setIsRevokeOthersOpen(false);
    await revokeOtherSessions();
  };

  const formatAuditEventLabel = (eventType: string): string => {
    const map: Record<string, { en: string; id: string }> = {
      login_verified: { en: 'Verified sign-in', id: 'Login terverifikasi' },
      login_new_device: { en: 'Sign-in from new device', id: 'Login dari perangkat baru' },
      logout: { en: 'Signed out', id: 'Keluar dari akun' },
      idle_timeout_logout: { en: 'Auto-locked after inactivity', id: 'Kunci otomatis saat diam' },
      session_revoked: { en: 'Device session revoked', id: 'Sesi perangkat dicabut' },
      sessions_revoked_others: { en: 'Other sessions signed out', id: 'Perangkat lain dikeluarkan' },
      backup_json_exported: { en: 'Exported JSON backup', id: 'Ekspor cadangan JSON' },
      backup_json_restored: { en: 'Restored JSON backup', id: 'Pulihkan cadangan JSON' },
      workspace_reset: { en: 'Workspace data reset', id: 'Reset data ruang kerja' },
    };
    return map[eventType] ? map[eventType][language] : eventType;
  };

  const dateLocale = language === 'id' ? 'id-ID' : 'en-US';
  const currentRiskLevel = securitySession?.risk.riskLevel || 'low';
  const idleMinutes =
    typeof settings.idleTimeoutMinutes === 'number' ? settings.idleTimeoutMinutes : 30;
  const activeSessions = securityOverview?.sessions || [];
  const otherSessionCount = activeSessions.filter((s) => !s.isCurrent).length;
  const auditLogs = securityOverview?.auditLogs || [];

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      {/* Settings Header */}
      <div className="p-5 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
        <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
          <Settings className="w-4 h-4 text-amber-600" />
          <span>{t('settings.title')}</span>
        </h2>
        <p className="text-xs text-neutral-500 mt-0.5">{t('settings.subtitle')}</p>
      </div>

      {/* Workspace Identity & Cloudflare D1 Storage */}
      {authUser && (
        <section className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-5">
          <div className="flex items-center justify-between gap-2 border-b border-neutral-100 dark:border-neutral-800 pb-3">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-amber-600" />
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {t('settings.accountTitle')}
              </h3>
            </div>
            <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400">
              {databaseInfo?.provider === 'cloudflare-d1'
                ? `Cloudflare D1${databaseInfo.databaseIdMasked ? ` · ${databaseInfo.databaseIdMasked}` : ''}`
                : 'D1 SQLite Engine'}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {authUser.photoURL ? (
                <img
                  src={authUser.photoURL}
                  alt={authUser.displayName || 'Author'}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover border border-neutral-200 dark:border-neutral-700"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-amber-600 text-white flex items-center justify-center font-editorial font-bold text-sm">
                  {(authUser.displayName || 'W').charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <div className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                  {authUser.displayName || 'EasyWrite Author'}
                </div>
                <div className="text-xs text-neutral-500 flex flex-wrap items-center gap-2">
                  <span>{authUser.email}</span>
                  <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    ·{' '}
                    {securityOverview?.emailVerified ?? securitySession?.emailVerified ?? authUser.emailVerified
                      ? t('security.verifiedEmail')
                      : t('security.unverifiedEmail')}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t('settings.signOut')}</span>
            </button>
          </div>
        </section>
      )}

      {/* Security & Login Risk Management */}
      {authUser && (
        <section className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-100 dark:border-neutral-800 pb-3">
            <div className="flex items-center gap-2">
              {currentRiskLevel === 'low' ? (
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              )}
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {t('security.title')}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`text-[11px] font-semibold uppercase tracking-wide ${
                  currentRiskLevel === 'low'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : currentRiskLevel === 'medium'
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {currentRiskLevel === 'low'
                  ? t('security.riskLow')
                  : currentRiskLevel === 'medium'
                  ? t('security.riskMedium')
                  : t('security.riskHigh')}
              </span>
              <button
                type="button"
                onClick={() => void refreshSecurityOverview()}
                disabled={isLoadingSecurity}
                className="p-1.5 text-neutral-500 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors"
                title={language === 'id' ? 'Segarkan status keamanan' : 'Refresh security overview'}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSecurity ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          <p className="text-xs text-neutral-500 leading-relaxed">{t('security.subtitle')}</p>

          {/* Inactivity Auto-Lock Selector */}
          <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200/80 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              <div>
                <div className="font-semibold text-neutral-800 dark:text-neutral-200">
                  {t('security.idleTimeoutLabel')}
                </div>
                <div className="text-[11px] text-neutral-500">
                  {language === 'id'
                    ? 'Otomatis keluar & bersihkan cache perangkat saat tidak aktif.'
                    : 'Automatically signs out and clears local device cache when idle.'}
                </div>
              </div>
            </div>
            <select
              value={idleMinutes}
              onChange={(e) => handleIdleTimeoutChange(Number(e.target.value))}
              className="px-3 py-1.5 text-base sm:text-xs font-medium bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100"
            >
              <option value={15}>{t('security.idle15')}</option>
              <option value={30}>{t('security.idle30')}</option>
              <option value={60}>{t('security.idle60')}</option>
              <option value={0}>{t('security.idleOff')}</option>
            </select>
          </div>

          {/* Active Sessions List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                <Monitor className="w-3.5 h-3.5 text-neutral-500" />
                <span>
                  {t('security.activeSessions')} ({activeSessions.length})
                </span>
              </h4>
              {otherSessionCount > 0 && (
                <button
                  type="button"
                  onClick={() => setIsRevokeOthersOpen(true)}
                  className="text-xs font-medium text-rose-700 dark:text-rose-400 hover:underline whitespace-nowrap"
                >
                  {t('security.revokeOthers')}
                </button>
              )}
            </div>

            <div className="divide-y divide-neutral-100 dark:divide-neutral-800 rounded-xl border border-neutral-200/80 dark:border-neutral-800 overflow-hidden">
              {activeSessions.length === 0 ? (
                <div className="p-3 text-xs text-neutral-500">
                  {securitySession
                    ? `${securitySession.deviceLabel} · ${securitySession.ipMasked}`
                    : '—'}
                </div>
              ) : (
                activeSessions.map((sess) => (
                  <div
                    key={sess.sessionId}
                    className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white dark:bg-neutral-900/60"
                  >
                    <div className="text-xs space-y-0.5 min-w-0">
                      <div className="font-medium text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                        <span className="truncate">{sess.deviceLabel}</span>
                        {sess.isCurrent && (
                          <span className="text-[10px] font-mono uppercase text-emerald-700 dark:text-emerald-400">
                            · {t('security.currentSession')}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-neutral-500">
                        {sess.ipMasked} ·{' '}
                        {new Date(sess.lastSeenAt).toLocaleString(dateLocale)}
                      </div>
                    </div>

                    {!sess.isCurrent && (
                      <button
                        type="button"
                        disabled={revokingId === sess.sessionId}
                        onClick={() => void handleRevokeSingle(sess.sessionId)}
                        className="px-2.5 py-1 text-[11px] font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950/70 disabled:opacity-50 whitespace-nowrap self-start sm:self-center"
                      >
                        {revokingId === sess.sessionId ? '...' : t('security.revoke')}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Security Audit Log */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-neutral-500" />
              <span>{t('security.auditLogTitle')}</span>
            </h4>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-neutral-500">{t('security.noAuditLogs')}</p>
            ) : (
              <div className="max-h-48 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 rounded-xl border border-neutral-200/80 dark:border-neutral-800">
                {auditLogs.slice(0, 12).map((log) => (
                  <div
                    key={log.id}
                    className="px-3 py-2 flex items-center justify-between gap-3 text-[11px]"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-neutral-800 dark:text-neutral-200">
                        {formatAuditEventLabel(log.eventType)}
                      </span>
                      <span className="text-neutral-500 ml-2">
                        {log.deviceLabel} · {log.ipMasked}
                      </span>
                    </div>
                    <span className="text-neutral-400 font-mono shrink-0">
                      {new Date(log.createdAt).toLocaleString(dateLocale)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Data Backup & Privacy (Local JSON Archive) */}
      <section className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-5">
        <div className="flex items-center gap-2 border-b border-neutral-100 dark:border-neutral-800 pb-3">
          <FileJson className="w-4 h-4 text-amber-600" />
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {t('settings.backupTitle')}
          </h3>
        </div>
        <p className="text-xs text-neutral-500 leading-relaxed">{t('settings.backupDesc')}</p>

        <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200/80 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-neutral-900 dark:text-neutral-100">
              <FileJson className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{language === 'id' ? 'Cadangan Berkas JSON Lokal' : 'Local JSON File Backup'}</span>
            </div>
            <p className="text-[11px] text-neutral-500 leading-relaxed">
              {language === 'id'
                ? 'Unduh salinan lengkap ruang kerja Anda sebagai berkas .json untuk penyimpanan offline atau pemulihan manual kapan saja.'
                : 'Download a standalone .json archive of your workspace for offline safekeeping or manual restore anytime.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 rounded-lg hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{t('settings.exportJson')}</span>
            </button>
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 border border-neutral-200 dark:border-neutral-700 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-700 cursor-pointer transition-colors whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" />
              <span>{t('settings.restoreJson')}</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 flex justify-end">
          <button
            type="button"
            disabled={isResetting}
            onClick={() => setIsResetModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950/70 disabled:opacity-50 transition-colors"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? 'animate-spin' : ''}`} />
            <span>{isResetting ? t('settings.resettingData') : t('settings.resetData')}</span>
          </button>
        </div>
      </section>

      {/* Author Profile Form */}
      <form
        onSubmit={handleSaveProfile}
        className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4"
      >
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
              className="w-full px-3 py-1.5 text-base sm:text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100"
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
              className="w-full px-3 py-1.5 text-base sm:text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100"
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
            className="w-48 px-3 py-1.5 text-base sm:text-xs font-mono bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100"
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
        <p className="text-xs text-neutral-500">{t('settings.languageDesc')}</p>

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
        <p className="text-xs text-neutral-500">{t('settings.appearanceDesc')}</p>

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
            title={`${t('settings.systemTheme')} (${
              resolvedTheme === 'dark' ? t('settings.darkTheme') : t('settings.lightTheme')
            })`}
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

      {/* Dashboard Widget Customization */}
      <section className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-neutral-100 dark:border-neutral-800 pb-3">
          <Sliders className="w-4 h-4 text-amber-600" />
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {t('settings.widgetsTitle')}
          </h3>
        </div>
        <p className="text-xs text-neutral-500">{t('settings.widgetsDesc')}</p>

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

      {/* Writing Assistance & Bilingual Proofreading */}
      <section className="p-6 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs space-y-4">
        <div className="flex items-center gap-2 border-b border-neutral-100 dark:border-neutral-800 pb-3">
          <SpellCheck className="w-4 h-4 text-amber-600" />
          <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
            {t('settings.assistTitle')}
          </h3>
        </div>
        <p className="text-xs text-neutral-500 leading-relaxed">{t('settings.assistDesc')}</p>

        <div className="space-y-3">
          <label className="flex items-start justify-between gap-4 p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/20 cursor-pointer">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                {t('settings.autoCapToggle')}
              </div>
              <p className="text-[11px] text-neutral-500 leading-relaxed">
                {t('settings.autoCapToggleDesc')}
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.autoCapitalizeEnabled ?? true}
              onChange={(e) =>
                void updateSettings({ autoCapitalizeEnabled: e.target.checked })
              }
              className="mt-0.5 rounded text-amber-600 shrink-0"
            />
          </label>

          <label className="flex items-start justify-between gap-4 p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/20 cursor-pointer">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                {t('settings.proofreadToggle')}
              </div>
              <p className="text-[11px] text-neutral-500 leading-relaxed">
                {t('settings.proofreadToggleDesc')}
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.proofreadingEnabled ?? true}
              onChange={(e) =>
                void updateSettings({ proofreadingEnabled: e.target.checked })
              }
              className="mt-0.5 rounded text-amber-600 shrink-0"
            />
          </label>

          <div className="p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
              {t('settings.proofLangLabel')}
            </span>
            <select
              value={settings.proofreadingLanguage || 'auto'}
              onChange={(e) =>
                void updateSettings({
                  proofreadingLanguage: e.target.value as 'auto' | 'en' | 'id',
                })
              }
              className="px-3 py-1.5 text-base sm:text-xs font-medium bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100"
            >
              <option value="auto">
                {language === 'id'
                  ? 'Otomatis (Ikuti bahasa bab / antarmuka)'
                  : 'Auto (Detect chapter / UI language)'}
              </option>
              <option value="id">Bahasa Indonesia (EYD / KBBI)</option>
              <option value="en">English (US/UK Fiction)</option>
            </select>
          </div>

          <div className="p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/20 space-y-2.5">
            <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
              {t('settings.dictionaryLabel')}
            </div>
            {!(settings.proofreadingIgnoredWords && settings.proofreadingIgnoredWords.length > 0) ? (
              <p className="text-[11px] text-neutral-500">{t('settings.dictionaryEmpty')}</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {settings.proofreadingIgnoredWords.map((word) => (
                  <span
                    key={word}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono rounded-md bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300"
                  >
                    <span>{word}</span>
                    <button
                      type="button"
                      onClick={() =>
                        void updateSettings({
                          proofreadingIgnoredWords: (
                            settings.proofreadingIgnoredWords || []
                          ).filter((w) => w !== word),
                        })
                      }
                      className="text-neutral-400 hover:text-rose-600 dark:hover:text-rose-400"
                      aria-label={`${t('common.remove')} ${word}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Keyboard Shortcuts Reference */}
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
            <div
              key={key}
              className="p-2.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/30 flex items-center justify-between"
            >
              <span className="text-neutral-600 dark:text-neutral-400">{desc}</span>
              <kbd className="px-2 py-0.5 rounded bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 font-mono text-[11px] font-semibold">
                {key}
              </kbd>
            </div>
          ))}
        </div>
      </section>

      <ConfirmModal
        isOpen={isResetModalOpen}
        title={t('settings.resetConfirmTitle')}
        message={t('settings.resetConfirmMessage')}
        confirmLabel={t('settings.resetConfirmCta')}
        isDestructive
        onConfirm={handleConfirmReset}
        onCancel={() => setIsResetModalOpen(false)}
      />

      <ConfirmModal
        isOpen={isRevokeOthersOpen}
        title={t('security.revokeOthersTitle')}
        message={t('security.revokeOthersMessage')}
        confirmLabel={t('security.revokeOthers')}
        isDestructive
        onConfirm={handleConfirmRevokeOthers}
        onCancel={() => setIsRevokeOthersOpen(false)}
      />

      <BackupRestoreModal
        isOpen={Boolean(restoreModalPayload)}
        rawJson={restoreModalPayload?.rawJson || ''}
        fileName={restoreModalPayload?.fileName}
        onClose={() => setRestoreModalPayload(null)}
      />
    </div>
  );
};
