import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  detectBackupProjectConflicts,
  parseAndValidateWorkspaceBackup,
} from '../../utils/backup';
import {
  AlertTriangle,
  CheckCircle2,
  FileJson,
  Layers,
  Loader2,
  ShieldAlert,
  X,
} from 'lucide-react';

interface BackupRestoreModalProps {
  isOpen: boolean;
  rawJson: string;
  fileName?: string;
  onClose: () => void;
  onRestored?: () => void;
}

export const BackupRestoreModal: React.FC<BackupRestoreModalProps> = ({
  isOpen,
  rawJson,
  fileName,
  onClose,
  onRestored,
}) => {
  const { projects, importWorkspaceData, showToast, language, t } = useApp();

  const parsed = useMemo(() => parseAndValidateWorkspaceBackup(rawJson), [rawJson]);
  const conflicts = useMemo(() => {
    if (!parsed.ok) {
      return { matchingIds: [], matchingTitles: [], existingCount: projects.length };
    }
    return detectBackupProjectConflicts(parsed.data.projects, projects);
  }, [parsed, projects]);

  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [conflictStrategy, setConflictStrategy] = useState<
    'keep_both' | 'skip_existing' | 'overwrite'
  >('keep_both');
  const [includeSettings, setIncludeSettings] = useState<boolean>(true);
  const [confirmOverwrite, setConfirmOverwrite] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMode('merge');
    setConflictStrategy('keep_both');
    setIncludeSettings(true);
    setConfirmOverwrite(false);
    setErrorText(null);
    setIsImporting(false);
  }, [isOpen, rawJson]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isImporting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, isImporting, onClose]);

  if (!isOpen) return null;

  const willPotentiallyOverwrite =
    (mode === 'replace' && projects.length > 0) ||
    (mode === 'merge' &&
      conflictStrategy === 'overwrite' &&
      (conflicts.matchingIds.length > 0 || conflicts.matchingTitles.length > 0));

  const payloadBytes = new Blob([rawJson]).size;
  const isNearVercelLimit = payloadBytes > 3.5 * 1024 * 1024;
  const canProceed =
    parsed.ok && !isImporting && (!willPotentiallyOverwrite || confirmOverwrite);

  const handleRestore = async () => {
    if (!parsed.ok || !canProceed) return;
    setIsImporting(true);
    setErrorText(null);

    try {
      const result = await importWorkspaceData(rawJson, {
        mode,
        conflictStrategy,
        confirmOverwrite: willPotentiallyOverwrite ? confirmOverwrite : false,
        includeSettings,
      });

      if (!result.ok) {
        const msg =
          language === 'id'
            ? result.errorId || result.error || t('settings.backupInvalid')
            : result.error || t('settings.backupInvalid');
        setErrorText(msg);
        return;
      }

      const restoredCount = result.importedProjects ?? parsed.summary.projectCount;
      showToast(
        language === 'id'
          ? `Cadangan berhasil dipulihkan (${restoredCount} proyek disinkronkan ke Cloudflare D1).`
          : `Backup restored (${restoredCount} project${restoredCount === 1 ? '' : 's'} synced to Cloudflare D1).`,
        'success'
      );
      onRestored?.();
      onClose();
    } catch (err: any) {
      setErrorText(
        err?.message ||
          (language === 'id'
            ? 'Gagal memulihkan cadangan ke server.'
            : 'Failed to restore backup to server.')
      );
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div
      onClick={() => !isImporting && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-xs overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t('backup.modalTitle')}
        className="w-full max-w-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] max-h-[90dvh]"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/60 flex items-center justify-center text-amber-700 dark:text-amber-400 shrink-0">
              <FileJson className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {t('backup.modalTitle')}
              </h3>
              {fileName && (
                <p className="text-[11px] text-neutral-500 font-mono truncate">{fileName}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={isImporting}
            onClick={onClose}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-md transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>{t('common.close')}</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!parsed.ok ? (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 space-y-2 text-xs text-rose-800 dark:text-rose-200">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>{t('backup.validationFailed')}</span>
              </div>
              <p className="leading-relaxed">
                {language === 'id' ? parsed.errorId : parsed.error}
              </p>
              <p className="text-[11px] opacity-80">
                {language === 'id'
                  ? 'Data ruang kerja Anda saat ini tetap aman dan tidak berubah.'
                  : 'Your existing workspace data remains untouched.'}
              </p>
            </div>
          ) : (
            <>
              {/* Validated Backup Summary */}
              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200/80 dark:border-neutral-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t('backup.validBadge')}</span>
                  </span>
                  <span className="text-[11px] font-mono text-neutral-500">
                    {parsed.summary.schemaVersionLabel}
                    {parsed.summary.exportedAt
                      ? ` · ${new Date(parsed.summary.exportedAt).toLocaleString(
                          language === 'id' ? 'id-ID' : 'en-US'
                        )}`
                      : ''}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="p-2 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800">
                    <div className="text-[10px] text-neutral-400 uppercase">{t('nav.projects')}</div>
                    <div className="font-mono font-semibold text-neutral-900 dark:text-neutral-100">
                      {parsed.summary.projectCount}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800">
                    <div className="text-[10px] text-neutral-400 uppercase">{t('tab.chapters')}</div>
                    <div className="font-mono font-semibold text-neutral-900 dark:text-neutral-100">
                      {parsed.summary.chapterCount}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800">
                    <div className="text-[10px] text-neutral-400 uppercase">{t('tab.characters')}</div>
                    <div className="font-mono font-semibold text-neutral-900 dark:text-neutral-100">
                      {parsed.summary.characterCount}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200/70 dark:border-neutral-800">
                    <div className="text-[10px] text-neutral-400 uppercase">
                      {language === 'id' ? 'Riwayat / Aset' : 'Snapshots / Media'}
                    </div>
                    <div className="font-mono font-semibold text-neutral-900 dark:text-neutral-100">
                      {parsed.summary.snapshotCount} / {parsed.summary.imageAssetCount}
                    </div>
                  </div>
                </div>

                {parsed.summary.projectTitles.length > 0 && (
                  <div className="text-[11px] text-neutral-600 dark:text-neutral-400">
                    <span className="font-medium text-neutral-700 dark:text-neutral-300">
                      {language === 'id' ? 'Judul dalam cadangan: ' : 'Included stories: '}
                    </span>
                    <span>
                      {parsed.summary.projectTitles.slice(0, 5).join(', ')}
                      {parsed.summary.projectTitles.length > 5
                        ? ` (+${parsed.summary.projectTitles.length - 5})`
                        : ''}
                    </span>
                  </div>
                )}
              </div>

              {isNearVercelLimit && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {language === 'id'
                      ? `Ukuran cadangan cukup besar (${(payloadBytes / (1024 * 1024)).toFixed(1)} MB). Jika melebihi batas unggahan 4,5 MB Vercel, pertimbangkan ekspor per cerita.`
                      : `Backup file is large (${(payloadBytes / (1024 * 1024)).toFixed(1)} MB). If it exceeds Vercel's 4.5 MB request limit, consider exporting individual projects.`}
                  </span>
                </div>
              )}

              {/* Restore Strategy Selection */}
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-amber-600" />
                  <span>{t('backup.modeTitle')}</span>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  <label
                    className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                      mode === 'merge'
                        ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-50 dark:bg-neutral-800/60'
                        : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50/50 dark:hover:bg-neutral-800/30'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        name="restore-mode"
                        checked={mode === 'merge'}
                        onChange={() => {
                          setMode('merge');
                          setConfirmOverwrite(false);
                        }}
                        className="mt-0.5 text-amber-600"
                      />
                      <div className="space-y-1 flex-1">
                        <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                          {t('backup.modeMergeTitle')}
                        </div>
                        <p className="text-[11px] text-neutral-500">
                          {t('backup.modeMergeDesc')}
                        </p>

                        {mode === 'merge' && projects.length > 0 && (
                          <div className="pt-2 space-y-1.5">
                            <div className="text-[11px] font-medium text-neutral-700 dark:text-neutral-300">
                              {t('backup.conflictTitle')}
                            </div>
                            <select
                              value={conflictStrategy}
                              onChange={(e) => {
                                setConflictStrategy(
                                  e.target.value as 'keep_both' | 'skip_existing' | 'overwrite'
                                );
                                setConfirmOverwrite(false);
                              }}
                              className="w-full px-2.5 py-1.5 text-base sm:text-xs bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-800 dark:text-neutral-200"
                            >
                              <option value="keep_both">{t('backup.conflictKeepBoth')}</option>
                              <option value="skip_existing">{t('backup.conflictSkip')}</option>
                              <option value="overwrite">{t('backup.conflictOverwrite')}</option>
                            </select>
                            {(conflicts.matchingIds.length > 0 ||
                              conflicts.matchingTitles.length > 0) && (
                              <p className="text-[11px] text-amber-700 dark:text-amber-400">
                                {language === 'id'
                                  ? `Terdeteksi ${Math.max(
                                      conflicts.matchingIds.length,
                                      conflicts.matchingTitles.length
                                    )} proyek dengan ID/judul yang sama di ruang kerja Anda.`
                                  : `Detected ${Math.max(
                                      conflicts.matchingIds.length,
                                      conflicts.matchingTitles.length
                                    )} project(s) matching existing IDs or titles in your workspace.`}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </label>

                  <label
                    className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                      mode === 'replace'
                        ? 'border-rose-500 bg-rose-50/50 dark:bg-rose-950/30'
                        : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50/50 dark:hover:bg-neutral-800/30'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="radio"
                        name="restore-mode"
                        checked={mode === 'replace'}
                        onChange={() => {
                          setMode('replace');
                          setConfirmOverwrite(false);
                        }}
                        className="mt-0.5 text-rose-600"
                      />
                      <div className="space-y-0.5">
                        <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                          {t('backup.modeReplaceTitle')}
                        </div>
                        <p className="text-[11px] text-neutral-500">
                          {t('backup.modeReplaceDesc')}
                        </p>
                      </div>
                    </div>
                  </label>
                </div>
              </div>

              {parsed.summary.hasSettings && (
                <label className="flex items-center gap-2 text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={includeSettings}
                    onChange={(e) => setIncludeSettings(e.target.checked)}
                    className="rounded text-amber-600"
                  />
                  <span>{t('backup.includeSettings')}</span>
                </label>
              )}

              {/* Explicit Overwrite Confirmation */}
              {willPotentiallyOverwrite && (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-800 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>{t('backup.overwriteWarningTitle')}</span>
                  </div>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                    {mode === 'replace'
                      ? t('backup.overwriteWarningReplace')
                      : t('backup.overwriteWarningMerge')}
                  </p>
                  <label className="flex items-start gap-2 text-xs font-medium text-amber-950 dark:text-amber-100 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={confirmOverwrite}
                      onChange={(e) => setConfirmOverwrite(e.target.checked)}
                      className="mt-0.5 rounded text-rose-600"
                    />
                    <span>{t('backup.confirmOverwriteCheck')}</span>
                  </label>
                </div>
              )}

              {errorText && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300">
                  {errorText}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-950/40 flex justify-end gap-2 shrink-0">
          <button
            type="button"
            disabled={isImporting}
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-700 disabled:opacity-50"
          >
            {t('common.cancel')}
          </button>
          {parsed.ok && (
            <button
              type="button"
              disabled={!canProceed}
              onClick={handleRestore}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg shadow-xs disabled:opacity-45 disabled:cursor-not-allowed transition-colors ${
                willPotentiallyOverwrite
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : 'bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 hover:bg-neutral-800 dark:hover:bg-neutral-200'
              }`}
            >
              {isImporting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {isImporting ? t('backup.restoringBtn') : t('backup.restoreBtn')}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
