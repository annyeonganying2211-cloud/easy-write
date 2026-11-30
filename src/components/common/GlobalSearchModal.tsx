import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { Search, BookOpen, Users, FileText, StickyNote, Activity as ActivityIcon, X, ArrowRight } from 'lucide-react';
import {
  translateRole,
  translateStatus,
  getLocaleForLanguage,
  localizeActivityAction,
  localizeActivityDetails,
} from '../../utils/i18n';

export const GlobalSearchModal: React.FC = () => {
  const {
    isSearchOpen,
    setIsSearchOpen,
    projects,
    activities,
    setActiveProjectId,
    setActivePage,
    setActiveProjectTab,
    setSelectedCharacterId,
    language,
    t,
  } = useApp();

  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isSearchOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
    }
  }, [isSearchOpen]);

  // Grouped search results
  const results = useMemo(() => {
    if (!query.trim()) return null;
    const q = query.toLowerCase().trim();

    // 1. Projects
    const matchedProjects = projects.filter(p =>
      p.title.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.genre.toLowerCase().includes(q) ||
      (p.tags && p.tags.some(t => t.toLowerCase().includes(q)))
    );

    // 2. Characters
    const matchedCharacters: Array<{ character: any; project: any }> = [];
    projects.forEach(p => {
      (p.characters || []).forEach(c => {
        if (
          c.name.toLowerCase().includes(q) ||
          (c.nickname && c.nickname.toLowerCase().includes(q)) ||
          c.role.toLowerCase().includes(q) ||
          c.appearance.toLowerCase().includes(q) ||
          c.personality.toLowerCase().includes(q) ||
          c.story?.goals.toLowerCase().includes(q)
        ) {
          matchedCharacters.push({ character: c, project: p });
        }
      });
    });

    // 3. Chapters
    const matchedChapters: Array<{ chapter: any; project: any }> = [];
    projects.forEach(p => {
      (p.chapters || []).forEach(ch => {
        if (
          ch.title.toLowerCase().includes(q) ||
          ch.summary.toLowerCase().includes(q) ||
          (ch.notes && ch.notes.toLowerCase().includes(q))
        ) {
          matchedChapters.push({ chapter: ch, project: p });
        }
      });
    });

    // 4. Notes
    const matchedNotes: Array<{ note: any; project: any }> = [];
    projects.forEach(p => {
      (p.notes || []).forEach(n => {
        if (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          (n.tags && n.tags.some(t => t.toLowerCase().includes(q)))
        ) {
          matchedNotes.push({ note: n, project: p });
        }
      });
    });

    // 5. Activities
    const matchedActivities = activities.filter(a => {
      const localizedAction = localizeActivityAction(language, a.action);
      const localizedDetails = localizeActivityDetails(language, a.details);
      return (
        a.action.toLowerCase().includes(q) ||
        localizedAction.toLowerCase().includes(q) ||
        a.projectName.toLowerCase().includes(q) ||
        (a.details && a.details.toLowerCase().includes(q)) ||
        (localizedDetails && localizedDetails.toLowerCase().includes(q))
      );
    }).slice(0, 5);

    const totalCount =
      matchedProjects.length +
      matchedCharacters.length +
      matchedChapters.length +
      matchedNotes.length +
      matchedActivities.length;

    return {
      projects: matchedProjects,
      characters: matchedCharacters,
      chapters: matchedChapters,
      notes: matchedNotes,
      activities: matchedActivities,
      totalCount,
    };
  }, [query, projects, activities, language]);

  const dateLocale = getLocaleForLanguage(language);

  if (!isSearchOpen) return null;

  const handleSelectProject = (projectId: string) => {
    setActiveProjectId(projectId);
    setActivePage('project-detail');
    setActiveProjectTab('overview');
    setIsSearchOpen(false);
  };

  const handleSelectCharacter = (projectId: string, characterId: string) => {
    setActiveProjectId(projectId);
    setActivePage('project-detail');
    setActiveProjectTab('characters');
    setSelectedCharacterId(characterId);
    setIsSearchOpen(false);
  };

  const handleSelectChapter = (projectId: string) => {
    setActiveProjectId(projectId);
    setActivePage('project-detail');
    setActiveProjectTab('writing');
    setIsSearchOpen(false);
  };

  const handleSelectNote = (projectId: string) => {
    setActiveProjectId(projectId);
    setActivePage('project-detail');
    setActiveProjectTab('notes');
    setIsSearchOpen(false);
  };

  const handleSelectActivity = (projectId: string) => {
    setActiveProjectId(projectId);
    setActivePage('progress');
    setIsSearchOpen(false);
  };

  return (
    <div
      onClick={() => setIsSearchOpen(false)}
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
        role="dialog"
        aria-modal="true"
        aria-label={t('settings.shortcutSearch')}
      >
        {/* Search Input Box */}
        <div className="flex items-center px-4 py-3.5 border-b border-neutral-200 dark:border-neutral-800 gap-3">
          <Search className="w-5 h-5 text-neutral-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('search.placeholder')}
            className="w-full bg-transparent text-sm text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="px-2 py-1 text-xs font-medium text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded transition-colors shrink-0"
              title={t('common.clear')}
            >
              {t('common.clear')}
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsSearchOpen(false)}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-md transition-colors shrink-0"
            aria-label={t('common.close')}
            title={`${t('common.close')} (Esc)`}
          >
            <X className="w-3.5 h-3.5" />
            <span>{t('common.close')}</span>
          </button>
        </div>

        {/* Results Area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {!query.trim() && (
            <div className="py-8 text-center text-sm text-neutral-400">
              {t('search.emptyPrompt')}
              <div className="mt-3 flex justify-center gap-2 text-xs text-neutral-500">
                <span>{t('search.trySearching')}</span>
                <button onClick={() => setQuery('Seven Vengeances')} className="underline hover:text-amber-600">Seven Vengeances</button>
                <span>·</span>
                <button onClick={() => setQuery('Aditama')} className="underline hover:text-amber-600">Aditama</button>
                <span>·</span>
                <button onClick={() => setQuery(language === 'id' ? 'Bab' : 'Chapter')} className="underline hover:text-amber-600">
                  {t('export.chapter')}
                </button>
              </div>
            </div>
          )}

          {results && results.totalCount === 0 && (
            <div className="py-12 text-center text-neutral-400">
              <p className="text-sm">{t('search.noResults')} "{query}".</p>
            </div>
          )}

          {results && results.totalCount > 0 && (
            <div className="space-y-6">
              {/* Projects Group */}
              {results.projects.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{t('nav.projects')} ({results.projects.length})</span>
                  </div>
                  <div className="space-y-1">
                    {results.projects.map(proj => (
                      <button
                        key={proj.id}
                        onClick={() => handleSelectProject(proj.id)}
                        className="w-full text-left p-2.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-between group transition-colors"
                      >
                        <div>
                          <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100 group-hover:text-amber-600 dark:group-hover:text-amber-400">
                            {proj.title}
                          </div>
                          <div className="text-xs text-neutral-500 line-clamp-1">
                            {proj.genre} · {proj.overallCompleteness}% {t('dash.completed')} · {proj.currentWordCount.toLocaleString()} {t('dash.words')}
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-neutral-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Characters Group */}
              {results.characters.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    <span>{t('nav.characters')} ({results.characters.length})</span>
                  </div>
                  <div className="space-y-1">
                    {results.characters.map(({ character, project }) => (
                      <button
                        key={character.id}
                        onClick={() => handleSelectCharacter(project.id, character.id)}
                        className="w-full text-left p-2.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-between group transition-colors"
                      >
                        <div>
                          <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100 group-hover:text-amber-600 dark:group-hover:text-amber-400">
                            {character.name}
                            {character.nickname && <span className="font-normal text-neutral-500 ml-1.5">({character.nickname})</span>}
                          </div>
                          <div className="text-xs text-neutral-500">
                            {translateRole(language, character.role)} · {t('common.in')} {project.title}
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-neutral-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Chapters Group */}
              {results.chapters.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    <span>{t('tab.chapters')} ({results.chapters.length})</span>
                  </div>
                  <div className="space-y-1">
                    {results.chapters.map(({ chapter, project }) => (
                      <button
                        key={chapter.id}
                        onClick={() => handleSelectChapter(project.id)}
                        className="w-full text-left p-2.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-between group transition-colors"
                      >
                        <div>
                          <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100 group-hover:text-amber-600 dark:group-hover:text-amber-400">
                            {t('export.chapter')} {chapter.chapterNumber}: {chapter.title}
                          </div>
                          <div className="text-xs text-neutral-500 line-clamp-1">
                            {translateStatus(language, chapter.status)} · {chapter.wordCount.toLocaleString()} {t('dash.words')} · {t('common.in')} {project.title}
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-neutral-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Notes Group */}
              {results.notes.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <StickyNote className="w-3.5 h-3.5" />
                    <span>{t('tab.notes')} ({results.notes.length})</span>
                  </div>
                  <div className="space-y-1">
                    {results.notes.map(({ note, project }) => (
                      <button
                        key={note.id}
                        onClick={() => handleSelectNote(project.id)}
                        className="w-full text-left p-2.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-between group transition-colors"
                      >
                        <div>
                          <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100 group-hover:text-amber-600 dark:group-hover:text-amber-400">
                            {note.title}
                          </div>
                          <div className="text-xs text-neutral-500 line-clamp-1">
                            {note.content} · {t('common.in')} {project.title}
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-neutral-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Activity Group */}
              {results.activities.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <ActivityIcon className="w-3.5 h-3.5" />
                    <span>{t('dash.recentActivity')}</span>
                  </div>
                  <div className="space-y-1">
                    {results.activities.map(act => (
                      <button
                        key={act.id}
                        onClick={() => handleSelectActivity(act.projectId)}
                        className="w-full text-left p-2.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 flex items-center justify-between group transition-colors"
                      >
                        <div>
                          <div className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
                            {localizeActivityAction(language, act.action)}
                          </div>
                          <div className="text-xs text-neutral-500">
                            {act.projectName} · {new Date(act.timestamp).toLocaleDateString(dateLocale)}
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-neutral-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900 text-xs">
          <span className="text-neutral-400">
            {t('search.pressEscPrefix')} <kbd className="font-mono px-1.5 py-0.5 rounded bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-500">Esc</kbd> {t('search.pressEscSuffix')}
          </span>
          <button
            type="button"
            onClick={() => setIsSearchOpen(false)}
            className="px-3 py-1 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200/70 dark:hover:bg-neutral-800 rounded-md transition-colors"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
