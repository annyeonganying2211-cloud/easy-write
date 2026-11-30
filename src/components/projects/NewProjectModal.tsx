import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ProjectTemplate, ProjectStatus } from '../../types';
import { X, Book, FileText, Feather, Film, Sparkles, Palette, AlertCircle, RotateCw } from 'lucide-react';
import { ImageUpload } from '../common/ImageUpload';
import { NumericInput } from '../common/NumericInput';
import { translateTemplate, translateStatus } from '../../utils/i18n';

export const NewProjectModal: React.FC = () => {
  const { isNewProjectOpen, setIsNewProjectOpen, createProject, language, t } = useApp();

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState('Fantasy');
  const [status, setStatus] = useState<ProjectStatus>('Planning');
  const [template, setTemplate] = useState<ProjectTemplate>('Novel');
  const [targetWordCount, setTargetWordCount] = useState<number>(80000);
  const [targetChapterCount, setTargetChapterCount] = useState<number>(20);
  const [targetDate, setTargetDate] = useState('');
  const [dailyGoal, setDailyGoal] = useState<number>(1000);
  const [coverImage, setCoverImage] = useState<string>('');
  const [coverImageId, setCoverImageId] = useState<string>('');
  const [coverImageAlt, setCoverImageAlt] = useState<string>('');
  const [projectColor, setProjectColor] = useState('#d97706');
  const [tagsInput, setTagsInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  if (!isNewProjectOpen) return null;

  const templates: Array<{
    id: ProjectTemplate;
    name: string;
    description: string;
    icon: any;
    defaultWords: number;
    defaultChapters: number;
  }> = [
    { id: 'Novel', name: translateTemplate(language, 'Novel'), description: t('newProj.tmplNovelDesc'), icon: Book, defaultWords: 80000, defaultChapters: 24 },
    { id: 'Short Story', name: translateTemplate(language, 'Short Story'), description: t('newProj.tmplShortDesc'), icon: FileText, defaultWords: 7500, defaultChapters: 3 },
    { id: 'Fanfiction', name: translateTemplate(language, 'Fanfiction'), description: t('newProj.tmplFanficDesc'), icon: Sparkles, defaultWords: 45000, defaultChapters: 12 },
    { id: 'Script', name: translateTemplate(language, 'Script'), description: t('newProj.tmplScriptDesc'), icon: Film, defaultWords: 25000, defaultChapters: 40 },
    { id: 'Poetry', name: translateTemplate(language, 'Poetry'), description: t('newProj.tmplPoetryDesc'), icon: Feather, defaultWords: 5000, defaultChapters: 30 },
    { id: 'Custom', name: translateTemplate(language, 'Custom'), description: t('newProj.tmplCustomDesc'), icon: Palette, defaultWords: 50000, defaultChapters: 15 },
  ];

  const handleTemplateChange = (tmpl: ProjectTemplate) => {
    setTemplate(tmpl);
    const found = templates.find(t => t.id === tmpl);
    if (found) {
      setTargetWordCount(found.defaultWords);
      setTargetChapterCount(found.defaultChapters);
    }
  };

  const resetForm = () => {
    setTitle('');
    setSubtitle('');
    setDescription('');
    setGenre('Fantasy');
    setStatus('Planning');
    setTemplate('Novel');
    setTargetWordCount(80000);
    setTargetChapterCount(20);
    setTargetDate('');
    setDailyGoal(1000);
    setCoverImage('');
    setCoverImageId('');
    setCoverImageAlt('');
    setProjectColor('#d97706');
    setTagsInput('');
    setIsUploadingCover(false);
    setSubmitError(null);
  };

  const executeCreate = async () => {
    if (!title.trim() || isSubmitting || isUploadingCover) return;

    const tags = tagsInput
      .split(',')
      .map(t => t.trim())
      .filter(Boolean);

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await createProject({
        title: title.trim(),
        subtitle: subtitle.trim(),
        description: description.trim(),
        genre,
        status,
        template,
        targetWordCount: Number(targetWordCount) || 50000,
        targetChapterCount: Number(targetChapterCount) || 10,
        targetCompletionDate: targetDate || undefined,
        dailyWritingGoal: Number(dailyGoal) || 500,
        coverImage: coverImage.trim() || undefined,
        coverImageId: coverImageId.trim() || undefined,
        coverImageAlt: coverImageAlt.trim() || undefined,
        projectColor,
        tags,
      });

      resetForm();
      setIsNewProjectOpen(false);
    } catch {
      setSubmitError(t('newProj.submitError'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await executeCreate();
  };

  return (
    <div
      onClick={() => { if (!isSubmitting) setIsNewProjectOpen(false); }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl overflow-hidden my-8"
        role="dialog"
        aria-modal="true"
        aria-label={t('newProj.title')}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 dark:border-neutral-800">
          <div>
            <h3 className="text-lg font-editorial font-bold text-neutral-900 dark:text-neutral-50">
              {t('newProj.title')}
            </h3>
            <p className="text-xs text-neutral-500">
              {t('newProj.subtitle')}
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => setIsNewProjectOpen(false)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors disabled:opacity-50 shrink-0"
            aria-label={t('common.close')}
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">{t('common.close')}</span>
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Template Selection */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider block">
              {t('newProj.templateLabel')}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {templates.map(tmpl => {
                const Icon = tmpl.icon;
                const isSelected = template === tmpl.id;
                return (
                  <button
                    type="button"
                    key={tmpl.id}
                    onClick={() => handleTemplateChange(tmpl.id)}
                    className={`text-left p-3 rounded-lg border transition-all ${
                      isSelected
                        ? 'border-neutral-900 dark:border-neutral-100 bg-neutral-50 dark:bg-neutral-800/80 shadow-xs'
                        : 'border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 bg-white dark:bg-neutral-900'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <Icon className={`w-4 h-4 ${isSelected ? 'text-amber-600 dark:text-amber-400' : 'text-neutral-500'}`} />
                      <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                        {tmpl.name}
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-500 line-clamp-2 leading-tight">
                      {tmpl.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title & Subtitle */}
          <div className="space-y-3">
            <div>
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                {t('newProj.projectTitle')} <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('newProj.titlePlaceholder')}
                className="w-full px-3.5 py-2 text-sm bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-hidden focus:border-neutral-900 dark:focus:border-neutral-100"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                {t('newProj.subtitleOptional')}
              </label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder={t('newProj.subtitlePlaceholder')}
                className="w-full px-3.5 py-2 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-hidden"
              />
            </div>
          </div>

          {/* Description / Premise */}
          <div>
            <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
              {t('newProj.premiseLabel')}
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('newProj.premisePlaceholder')}
              className="w-full px-3.5 py-2 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-hidden resize-none"
            />
          </div>

          {/* Genre & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                {t('common.genre')}
              </label>
              <input
                type="text"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                placeholder={t('newProj.genrePlaceholder')}
                className="w-full px-3.5 py-2 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                {t('newProj.initialStatus')}
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full px-3.5 py-2 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden"
              >
                <option value="Idea">{translateStatus(language, 'Idea')}</option>
                <option value="Planning">{translateStatus(language, 'Planning')}</option>
                <option value="Drafting">{translateStatus(language, 'Drafting')}</option>
                <option value="Revising">{translateStatus(language, 'Revising')}</option>
                <option value="Completed">{translateStatus(language, 'Completed')}</option>
                <option value="On Hold">{translateStatus(language, 'On Hold')}</option>
              </select>
            </div>
          </div>

          {/* Project Cover Image */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider block">
              {t('newProj.coverOptional')}
            </label>
            <p className="text-[11px] text-neutral-500 mb-2">
              {t('newProj.coverHint')}
            </p>
            <ImageUpload
              currentImageUrl={coverImage}
              currentImageId={coverImageId}
              entityType="project_cover"
              aspectRatioLabel={t('proj.bookCoverRatio')}
              enableCropping={true}
              onUploadingChange={setIsUploadingCover}
              onImageChange={(img) => {
                setCoverImage(img?.url || '');
                setCoverImageId(img?.id || '');
                setCoverImageAlt(img?.altText || '');
              }}
            />
          </div>

          {/* Writing Targets */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200/80 dark:border-neutral-700/60">
            <div>
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                {t('projSettings.targetWords')}
              </label>
              <NumericInput
                value={targetWordCount}
                onValueChange={setTargetWordCount}
                placeholder={language === 'id' ? 'cth. 80000' : 'e.g. 80000'}
                className="w-full px-3 py-1.5 text-xs font-mono bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                {t('projSettings.targetChapters')}
              </label>
              <NumericInput
                value={targetChapterCount}
                onValueChange={setTargetChapterCount}
                placeholder={language === 'id' ? 'cth. 20' : 'e.g. 20'}
                className="w-full px-3 py-1.5 text-xs font-mono bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                {t('projSettings.dailyGoal')}
              </label>
              <NumericInput
                value={dailyGoal}
                onValueChange={setDailyGoal}
                placeholder={language === 'id' ? 'cth. 1000' : 'e.g. 1000'}
                className="w-full px-3 py-1.5 text-xs font-mono bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden"
              />
            </div>
          </div>

          {/* Target Date & Tags */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                {t('newProj.targetDate')}
              </label>
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full px-3.5 py-2 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                {t('common.tags')}
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder={t('newProj.tagsPlaceholder')}
                className="w-full px-3.5 py-2 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden"
              />
            </div>
          </div>

          {submitError && (
            <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{submitError}</span>
              </div>
              <button
                type="button"
                onClick={executeCreate}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-rose-600 text-white hover:bg-rose-700 shrink-0"
              >
                <RotateCw className="w-3 h-3" />
                <span>{t('common.retry')}</span>
              </button>
            </div>
          )}

          {/* Form Actions */}
          <div className="flex justify-end items-center gap-3 pt-4 border-t border-neutral-100 dark:border-neutral-800">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setIsNewProjectOpen(false)}
              className="px-4 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors disabled:opacity-50"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isUploadingCover}
              className="px-5 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors shadow-xs disabled:opacity-60"
            >
              {isSubmitting ? t('status.saving') : t('newProj.createCta')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
