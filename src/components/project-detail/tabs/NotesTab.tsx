import React, { useState, useEffect } from 'react';
import { useApp } from '../../../context/AppContext';
import { Note } from '../../../types';
import { ConfirmModal } from '../../common/ConfirmModal';
import { StickyNote, Plus, Pin, Star, Trash2, Edit2, Search, X } from 'lucide-react';

export const NotesTab: React.FC = () => {
  const { activeProject, addNote, updateNote, deleteNote, language, t } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [noteToDelete, setNoteToDelete] = useState<Note | null>(null);

  const [formTitle, setFormTitle] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formTags, setFormTags] = useState('');
  const [formPinned, setFormPinned] = useState(false);

  useEffect(() => {
    if (!isAdding) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsAdding(false);
        setEditingNote(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAdding]);

  if (!activeProject) return null;

  const notes = activeProject.notes || [];

  const filteredNotes = notes
    .filter(n => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        (n.tags && n.tags.some(t => t.toLowerCase().includes(q)))
      );
    })
    .sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

  const openAdd = () => {
    setFormTitle('');
    setFormContent('');
    setFormTags('');
    setFormPinned(false);
    setEditingNote(null);
    setIsAdding(true);
  };

  const openEdit = (n: Note) => {
    setEditingNote(n);
    setFormTitle(n.title);
    setFormContent(n.content);
    setFormTags((n.tags || []).join(', '));
    setFormPinned(n.isPinned);
    setIsAdding(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() && !formContent.trim()) return;

    const tags = formTags.split(',').map(t => t.trim()).filter(Boolean);

    if (editingNote) {
      await updateNote(activeProject.id, editingNote.id, {
        title: formTitle.trim() || t('notes.untitled'),
        content: formContent.trim(),
        tags,
        isPinned: formPinned,
      });
    } else {
      await addNote(activeProject.id, {
        title: formTitle.trim() || t('notes.untitled'),
        content: formContent.trim(),
        tags,
        isPinned: formPinned,
      });
    }

    setIsAdding(false);
    setEditingNote(null);
  };

  const togglePin = async (n: Note) => {
    await updateNote(activeProject.id, n.id, { isPinned: !n.isPinned });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-5 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
        <div>
          <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
            <StickyNote className="w-4 h-4 text-amber-600" />
            <span>{t('notes.title')}</span>
          </h3>
          <p className="text-xs text-neutral-500 mt-0.5">
            {t('notes.subtitle')}
          </p>
        </div>

        <button
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 hover:bg-neutral-800 rounded-lg transition-colors shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t('notes.newNote')}</span>
        </button>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t('notes.searchPlaceholder')}
          className="w-full pl-8 pr-3 py-2 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl text-xs text-neutral-900 dark:text-neutral-100 focus:outline-hidden"
        />
      </div>

      {/* Grid of Notes */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredNotes.map((note) => (
          <div
            key={note.id}
            className={`p-5 rounded-xl border transition-all flex flex-col justify-between group ${
              note.isPinned
                ? 'border-amber-300 dark:border-amber-700/60 bg-amber-50/20 dark:bg-amber-950/10'
                : 'border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900'
            }`}
          >
            <div>
              <div className="flex items-start justify-between gap-2 mb-2">
                <h4 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 line-clamp-1">
                  {note.title}
                </h4>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => togglePin(note)}
                    className={`p-1 rounded ${note.isPinned ? 'text-amber-600' : 'text-neutral-400 hover:text-neutral-700'}`}
                    title={note.isPinned ? t('notes.unpin') : t('notes.pin')}
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => openEdit(note)}
                    className="p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                    title={t('notes.editTooltip')}
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setNoteToDelete(note)}
                    className="p-1 text-neutral-400 hover:text-rose-600"
                    title={t('notes.deleteTooltip')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-xs text-neutral-600 dark:text-neutral-400 whitespace-pre-line leading-relaxed my-2 line-clamp-4">
                {note.content}
              </p>
            </div>

            <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-[11px] text-neutral-400">
              <span>{new Date(note.updatedAt).toLocaleDateString(language === 'id' ? 'id-ID' : undefined)}</span>
              {note.tags && note.tags.length > 0 && (
                <div className="flex gap-1">
                  {note.tags.slice(0, 2).map((tag, idx) => (
                    <span key={idx} className="bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded text-[10px]">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {filteredNotes.length === 0 && (
          <div className="col-span-full py-12 text-center rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-8">
            <StickyNote className="w-10 h-10 mx-auto text-neutral-400 mb-2" />
            <h4 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {t('notes.noNotesTitle')}
            </h4>
            <p className="text-xs text-neutral-500 max-w-sm mx-auto mb-4">
              {t('notes.noNotesDesc')}
            </p>
            <button
              onClick={openAdd}
              className="px-4 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800"
            >
              {t('notes.addFirstNote')}
            </button>
          </div>
        )}
      </div>

      {/* Add / Edit Note Modal */}
      {isAdding && (
        <div
          onClick={() => { setIsAdding(false); setEditingNote(null); }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl p-6"
            role="dialog"
            aria-modal="true"
            aria-label={editingNote ? t('notes.editNote') : t('notes.newNote')}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {editingNote ? t('notes.editNote') : t('notes.newNote')}
              </h3>
              <button
                type="button"
                onClick={() => { setIsAdding(false); setEditingNote(null); }}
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
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder={t('notes.titlePlaceholder')}
                  className="w-full px-3 py-1.5 text-xs border rounded-lg bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                  {t('common.content')}
                </label>
                <textarea
                  rows={5}
                  required
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder={t('notes.contentPlaceholder')}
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
                  placeholder={t('notes.tagsPlaceholder')}
                  className="w-full px-3 py-1.5 text-xs border rounded-lg bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="pinNoteCheck"
                  checked={formPinned}
                  onChange={(e) => setFormPinned(e.target.checked)}
                  className="rounded text-amber-600"
                />
                <label htmlFor="pinNoteCheck" className="text-xs text-neutral-700 dark:text-neutral-300 cursor-pointer">
                  {t('notes.pinCheckbox')}
                </label>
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
                  {t('notes.saveNote')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={!!noteToDelete}
        title={t('notes.deleteTitle')}
        message={
          language === 'id'
            ? `Apakah Anda yakin ingin menghapus catatan "${noteToDelete?.title}"?`
            : `Are you sure you want to delete note "${noteToDelete?.title}"?`
        }
        confirmLabel={t('notes.deleteConfirm')}
        isDestructive={true}
        onConfirm={() => {
          if (noteToDelete) {
            deleteNote(activeProject.id, noteToDelete.id);
            setNoteToDelete(null);
          }
        }}
        onCancel={() => setNoteToDelete(null)}
      />
    </div>
  );
};
