import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { parseAutomaticInput } from '../../utils/nlpParser';
import { AutoInputParseResult } from '../../types';
import { translateActionType } from '../../utils/i18n';
import { Sparkles, X, ArrowRight, CheckCircle2, RotateCcw, AlertCircle, HelpCircle } from 'lucide-react';

export const AutoInputModal: React.FC = () => {
  const {
    isAutoInputOpen,
    setIsAutoInputOpen,
    projects,
    activeProjectId,
    applyAutoInput,
    undoActivity,
    latestActivity,
    language,
    t,
  } = useApp();

  const [input, setInput] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [parsedResult, setParsedResult] = useState<AutoInputParseResult | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [appliedActivityId, setAppliedActivityId] = useState<string | null>(null);

  // Suggestion chips
  const samplePrompts =
    language === 'id'
      ? [
          'Saya menyelesaikan Bab 8 dari Seven Vengeances dan menulis sekitar 1.250 kata.',
          'Saya menulis 850 kata untuk Bab 2.',
          'Saya menyelesaikan lembar karakter untuk Aditama.',
          'Ubah status proyek menjadi Revisi.',
          'Menambahkan antagonis baru bernama Vane.',
        ]
      : [
          'I finished Chapter 8 of Seven Vengeances and wrote approximately 1,250 words.',
          'I wrote 850 words for Chapter 2 of The Starlight Archivist.',
          'I finished the character sheet for El.',
          'Changed project status of Whispering Pines to Revising.',
          'Added a new antagonist named Vane.',
        ];

  useEffect(() => {
    if (!isAutoInputOpen) {
      setInput('');
      setParsedResult(null);
      setAppliedActivityId(null);
    }
  }, [isAutoInputOpen]);

  useEffect(() => {
    if (isAutoInputOpen && input.trim() && !appliedActivityId) {
      const res = parseAutomaticInput(input, projects, activeProjectId, language);
      setParsedResult(res);
    }
  }, [language, isAutoInputOpen, input, projects, activeProjectId, appliedActivityId]);

  // Live or on-change parsing against live Cloudflare D1 projects
  const handleParse = async (textToParse: string) => {
    if (!textToParse.trim()) {
      setParsedResult(null);
      return;
    }
    setIsParsing(true);
    try {
      const res = parseAutomaticInput(textToParse, projects, activeProjectId, language);
      setParsedResult(res);
      if (res.detectedProjectId) {
        setSelectedProjectId(res.detectedProjectId);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsParsing(false);
    }
  };

  const handleApply = async () => {
    if (!parsedResult) return;
    
    // Override project if user changed select
    const finalResult = {
      ...parsedResult,
      detectedProjectId: selectedProjectId || parsedResult.detectedProjectId,
    };

    await applyAutoInput(finalResult);
    setAppliedActivityId(latestActivity ? latestActivity.id : `applied-${Date.now()}`);
  };

  const handleUndo = async () => {
    if (latestActivity) {
      await undoActivity(latestActivity.id);
      setAppliedActivityId(null);
      setParsedResult(null);
    }
  };

  if (!isAutoInputOpen) return null;

  return (
    <div
      onClick={() => setIsAutoInputOpen(false)}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        role="dialog"
        aria-modal="true"
        aria-label={t('autoInput.title')}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {t('autoInput.title')}
              </h3>
              <p className="text-xs text-neutral-500">
                {t('autoInput.subtitle')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsAutoInputOpen(false)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors shrink-0"
            aria-label={t('common.close')}
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">{t('common.close')}</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Quick Example Chips */}
          <div>
            <span className="text-[11px] font-medium text-neutral-400 uppercase tracking-wider block mb-1.5">
              {t('autoInput.tryExample')}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {samplePrompts.map((prompt, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setInput(prompt);
                    handleParse(prompt);
                  }}
                  className="px-2.5 py-1 text-xs text-left bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200/80 dark:hover:bg-neutral-700/80 rounded-md text-neutral-700 dark:text-neutral-300 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Natural Language Input Field */}
          <div>
            <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1.5">
              {t('autoInput.questionLabel')}
            </label>
            <div className="relative">
              <textarea
                rows={3}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  handleParse(e.target.value);
                }}
                placeholder={t('autoInput.placeholder')}
                className="w-full px-3.5 py-2.5 text-sm bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-hidden focus:border-amber-500 resize-none"
              />
            </div>
          </div>

          {/* Applied Success State with Instant Undo */}
          {appliedActivityId && (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <div className="text-xs font-semibold">{t('autoInput.successTitle')}</div>
                  <div className="text-xs text-emerald-700 dark:text-emerald-300">
                    {t('autoInput.successDesc')}
                  </div>
                </div>
              </div>
              <button
                onClick={handleUndo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white dark:bg-neutral-900 text-emerald-800 dark:text-emerald-300 rounded-lg border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100 transition-colors shadow-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('common.undo')}</span>
              </button>
            </div>
          )}

          {/* Live Parsing Preview & Confidence Confirmation */}
          {parsedResult && !appliedActivityId && (
            <div className="p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-800/30 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                  {t('autoInput.detectedTitle')}
                </span>
                <span className="text-xs font-mono tabular-nums text-neutral-500">
                  {t('autoInput.confidence')} {Math.round(parsedResult.confidence * 100)}%
                </span>
              </div>

              {/* Confidence check if below 0.8 */}
              {parsedResult.confidence < 0.8 && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-300">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
                  <div>
                    <div className="font-semibold">{t('autoInput.lowConfidenceTitle')}</div>
                    <div>
                      {language === 'id'
                        ? `Sepertinya pembaruan ini termasuk ke dalam "${parsedResult.detectedProjectTitle || 'sebuah proyek'}". Apakah sudah benar? Anda dapat memilih proyek lain di bawah ini.`
                        : `I think this belongs to "${parsedResult.detectedProjectTitle || 'a project'}". Is that correct? You can choose another project below.`}
                    </div>
                  </div>
                </div>
              )}

              {/* Target Project Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="text-neutral-500 block mb-1">{t('autoInput.targetProject')}</label>
                  <select
                    value={selectedProjectId || parsedResult.detectedProjectId || ''}
                    onChange={(e) => setSelectedProjectId(e.target.value)}
                    className="w-full px-3 py-1.5 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 font-medium focus:outline-hidden"
                  >
                    {projects.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({p.genre})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-neutral-500 block mb-1">{t('autoInput.actionType')}</label>
                  <div className="px-3 py-1.5 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg font-mono text-neutral-800 dark:text-neutral-200">
                    {translateActionType(language, parsedResult.actionType)}
                  </div>
                </div>
              </div>

              {/* Changes Preview (Section 13) */}
              <div>
                <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block mb-1.5">
                  {t('autoInput.changesToApply')}
                </span>
                <ul className="space-y-1.5 text-xs text-neutral-600 dark:text-neutral-300">
                  {parsedResult.changesDescription.map((desc, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">+</span>
                      <span>{desc}</span>
                    </li>
                  ))}
                  {parsedResult.changesDescription.length === 0 && (
                    <li className="text-neutral-400 italic">{t('autoInput.noChangesDetected')}</li>
                  )}
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex justify-between items-center px-6 py-4 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/40 dark:bg-neutral-900">
          <button
            type="button"
            onClick={() => setIsAutoInputOpen(false)}
            className="px-4 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700 rounded-lg transition-colors"
          >
            {t('common.close')}
          </button>

          {parsedResult && !appliedActivityId && (
            <button
              type="button"
              onClick={handleApply}
              disabled={isParsing || !parsedResult.detectedProjectId}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors shadow-xs disabled:opacity-50"
            >
              <span>{t('autoInput.applyChanges')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
