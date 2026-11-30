import React, { useState, useEffect } from 'react';
import { useApp } from '../../../context/AppContext';
import { WorldbuildingEntry, WorldCategory } from '../../../types';
import { ConfirmModal } from '../../common/ConfirmModal';
import { translateWorldCategory } from '../../../utils/i18n';
import { Globe, Plus, Trash2, Edit2, Search, Tag, X } from 'lucide-react';

export const WorldbuildingTab: React.FC = () => {
  const {
    activeProject,
    addWorldbuildingEntry,
    updateWorldbuildingEntry,
    deleteWorldbuildingEntry,
    language,
    t,
  } = useApp();

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingEntry, setEditingEntry] = useState<WorldbuildingEntry | null>(null);
  const [entryToDelete, setEntryToDelete] = useState<WorldbuildingEntry | null>(null);

  // Form state
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState<WorldCategory>('Lore');
  const [formContent, setFormContent] = useState('');
  const [formTags, setFormTags] = useState('');

  useEffect(() => {
    if (!isAdding) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsAdding(false);
        setEditingEntry(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAdding]);

  if (!activeProject) return null;

  const entries = activeProject.worldbuilding || [];

  const categories: WorldCategory[] = [
    'Location',
    'Lore',
    'Magic/Tech',
    'Culture',
    'Factions',
    'Timeline',
    'General',
  ];

  const filteredEntries = entries.filter(e => {
    if (selectedCategory !== 'all' && e.category !== selectedCategory) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        e.title.toLowerCase().includes(q) ||
        e.content.toLowerCase().includes(q) ||
        (e.tags && e.tags.some(t => t.toLowerCase().includes(q)))
      );
    }
    return true;
  });

  const openAdd = () => {
    setFormTitle('');
    setFormCategory('Lore');
    setFormContent('');
    setFormTags('');
    setEditingEntry(null);
    setIsAdding(true);
  };

  const openEdit = (e: WorldbuildingEntry) => {
    setEditingEntry(e);
    setFormTitle(e.title);
    setFormCategory(e.category);
    setFormContent(e.content);
    setFormTags((e.tags || []).join(', '));
    setIsAdding(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    const tags = formTags.split(',').map(t => t.trim()).filter(Boolean);

    if (editingEntry) {
      await updateWorldbuildingEntry(activeProject.id, editingEntry.id, {
        title: formTitle.trim(),
        category: formCategory,
        content: formContent.trim(),
        tags,
      });
    } else {
      await addWorldbuildingEntry(activeProject.id, {
        title: formTitle.trim(),
        category: formCategory,
        content: formContent.trim(),
        tags,
      });
    }

    setIsAdding(false);
    setEditingEntry(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-5 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
        <div>
          <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
            <Globe className="w-4 h-4 text-amber-600" />
            <span>{t('world.title')}</span>
          </h3>
          <p className="text-xs text-neutral-500 mt-0.5">
            {t('world.subtitle')}
          </p>
        </div>

        <button
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 hover:bg-neutral-800 rounded-lg transition-colors shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t('world.addEntry')}</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-neutral-900 p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 text-xs">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('world.searchPlaceholder')}
            className="w-full pl-8 pr-3 py-1.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-neutral-400">{t('world.category')}</span>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-2.5 py-1.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
          >
            <option value="all">{t('world.allCategories')}</option>
            {categories.map(c => (
              <option key={c} value={c}>{translateWorldCategory(language, c)}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Grid of Lore Entries */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredEntries.map((entry) => (
          <div
            key={entry.id}
            className="p-5 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs flex flex-col justify-between group"
          >
            <div>
              <div className="flex items-start justify-between gap-3 mb-2">
                <div>
                  <h4 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                    {entry.title}
                  </h4>
                  <span className="text-[11px] font-mono text-neutral-400">
                    {translateWorldCategory(language, entry.category)}
                  </span>
                </div>

                <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => openEdit(entry)}
                    className="p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                    title={t('world.editTooltip')}
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setEntryToDelete(entry)}
                    className="p-1 text-neutral-400 hover:text-rose-600"
                    title={t('world.deleteTooltip')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed whitespace-pre-line my-2">
                {entry.content}
              </p>
            </div>

            {entry.tags && entry.tags.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-3 border-t border-neutral-100 dark:border-neutral-800">
                {entry.tags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="text-[10px] font-mono px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-500"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}

        {filteredEntries.length === 0 && (
          <div className="col-span-full py-12 text-center rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-8">
            <Globe className="w-10 h-10 mx-auto text-neutral-400 mb-2" />
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {t('world.noEntriesTitle')}
            </h4>
            <p className="text-xs text-neutral-500 max-w-sm mx-auto mb-4">
              {t('world.noEntriesDesc')}
            </p>
            <button
              onClick={openAdd}
              className="px-4 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800"
            >
              {t('world.addFirstEntry')}
            </button>
          </div>
        )}
      </div>

      {/* Add / Edit Entry Modal */}
      {isAdding && (
        <div
          onClick={() => { setIsAdding(false); setEditingEntry(null); }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl p-6"
            role="dialog"
            aria-modal="true"
            aria-label={editingEntry ? t('world.editEntryTitle') : t('world.newEntryTitle')}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {editingEntry ? t('world.editEntryTitle') : t('world.newEntryTitle')}
              </h3>
              <button
                type="button"
                onClick={() => { setIsAdding(false); setEditingEntry(null); }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors"
                aria-label={t('common.close')}
              >
                <X className="w-3.5 h-3.5" />
                <span>{t('common.close')}</span>
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                  {t('common.title')}
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder={t('world.titlePlaceholder')}
                  className="w-full px-3 py-1.5 text-xs border rounded-lg bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                  {t('world.categoryLabel')}
                </label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value as WorldCategory)}
                  className="w-full px-3 py-1.5 text-xs border rounded-lg bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700"
                >
                  {categories.map(c => (
                    <option key={c} value={c}>{translateWorldCategory(language, c)}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                  {t('world.contentLabel')}
                </label>
                <textarea
                  rows={4}
                  required
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder={t('world.contentPlaceholder')}
                  className="w-full px-3 py-1.5 text-xs border rounded-lg bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 resize-none"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                  {t('common.tags')}
                </label>
                <input
                  type="text"
                  value={formTags}
                  onChange={(e) => setFormTags(e.target.value)}
                  placeholder={t('world.tagsPlaceholder')}
                  className="w-full px-3 py-1.5 text-xs border rounded-lg bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAdding(false)}
                  className="px-3 py-1.5 text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 rounded-md"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 rounded-md hover:bg-neutral-800"
                >
                  {t('world.saveEntry')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={!!entryToDelete}
        title={t('world.deleteTitle')}
        message={
          language === 'id'
            ? `Apakah Anda yakin ingin menghapus entri "${entryToDelete?.title}"?`
            : `Are you sure you want to delete "${entryToDelete?.title}"?`
        }
        confirmLabel={t('world.deleteConfirm')}
        isDestructive={true}
        onConfirm={() => {
          if (entryToDelete) {
            deleteWorldbuildingEntry(activeProject.id, entryToDelete.id);
            setEntryToDelete(null);
          }
        }}
        onCancel={() => setEntryToDelete(null)}
      />
    </div>
  );
};
