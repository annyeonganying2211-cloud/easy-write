import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { CharacterAvatar } from '../common/CharacterAvatar';
import { translateRole } from '../../utils/i18n';
import { Search, Users, ArrowRight, BookOpen, Star, Plus } from 'lucide-react';

export const CharactersView: React.FC = () => {
  const {
    projects,
    setActivePage,
    setActiveProjectId,
    setActiveProjectTab,
    setSelectedCharacterId,
    language,
    t,
  } = useApp();

  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Collect all characters with their project context
  const allCharacters = useMemo(() => {
    const list: Array<{ character: any; project: any }> = [];
    projects.forEach(p => {
      (p.characters || []).forEach(c => {
        list.push({ character: c, project: p });
      });
    });
    return list;
  }, [projects]);

  const filtered = useMemo(() => {
    return allCharacters.filter(({ character, project }) => {
      if (selectedProjectId !== 'all' && project.id !== selectedProjectId) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          character.name.toLowerCase().includes(q) ||
          (character.nickname && character.nickname.toLowerCase().includes(q)) ||
          character.role.toLowerCase().includes(q) ||
          character.appearance.toLowerCase().includes(q) ||
          character.personality.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allCharacters, selectedProjectId, searchQuery]);

  const handleOpenCharacter = (projectId: string, characterId: string) => {
    setActiveProjectId(projectId);
    setActivePage('project-detail');
    setActiveProjectTab('characters');
    setSelectedCharacterId(characterId);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-5 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
        <div>
          <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-600" />
            <span>{t('char.globalTitle')}</span>
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            {t('char.globalSubtitle')}
          </p>
        </div>

        <span className="text-xs font-mono tabular-nums text-neutral-400 self-start sm:self-center">
          {allCharacters.length} {t('char.totalCharacters')}
        </span>
      </div>

      {/* Filter bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-neutral-900 p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 text-xs">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('char.searchPlaceholder')}
            className="w-full pl-8 pr-3 py-1.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 focus:outline-hidden"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-neutral-400">{t('char.story')}</span>
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="px-2.5 py-1.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
          >
            <option value="all">{t('char.allStories')}</option>
            {projects.map(p => (
              <option key={p.id} value={p.id}>{p.title}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Grid of Characters */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map(({ character, project }) => (
          <div
            key={character.id}
            onClick={() => handleOpenCharacter(project.id, character.id)}
            className="flex flex-col justify-between p-5 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs hover:border-neutral-300 dark:hover:border-neutral-700 transition-all cursor-pointer group"
          >
            <div>
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="flex items-start gap-3">
                  <CharacterAvatar
                    name={character.name}
                    avatarUrl={character.avatarUrl}
                    altText={character.illustrationAlt}
                    role={character.role}
                    size="md"
                  />
                  <div>
                    <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                      {character.name}
                    </h3>
                    <div className="text-xs text-neutral-500 mt-0.5">
                      <span>{translateRole(language, character.role)}</span>
                      {character.nickname && (
                        <>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className="italic">"{character.nickname}"</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 shrink-0">
                  {character.occupation || t('char.castDefault')}
                </span>
              </div>

              <p className="text-xs text-neutral-600 dark:text-neutral-400 line-clamp-2 my-2 leading-relaxed">
                {character.appearance || character.background || t('char.noVisualDesc')}
              </p>
            </div>

            <div className="pt-3 mt-2 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between text-xs text-neutral-500">
              <span className="truncate max-w-[150px] font-medium text-neutral-700 dark:text-neutral-300">
                {project.title}
              </span>
              <span className="flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium group-hover:underline">
                <span>{t('char.viewSheet')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="col-span-full py-16 text-center rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-8">
            <Users className="w-10 h-10 mx-auto text-neutral-400 mb-2" />
            <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
              {t('char.noCharactersTitle')}
            </h3>
            <p className="text-xs text-neutral-500 max-w-sm mx-auto mb-4">
              {t('char.noGlobalDesc')}
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
