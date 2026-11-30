import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../../context/AppContext';
import { Character, CharacterRole, CharacterRelationship } from '../../../types';
import { ConfirmModal } from '../../common/ConfirmModal';
import { CharacterAvatar } from '../../common/CharacterAvatar';
import { ImageUpload } from '../../common/ImageUpload';
import {
  CharacterRelationshipGraph,
  DEFINED_RELATIONSHIP_TYPES,
} from './CharacterRelationshipGraph';
import { translateRelationshipType, translateRole } from '../../../utils/i18n';
import { generateStableId } from '../../../utils/firestoreRepository';
import {
  Users,
  Plus,
  Search,
  Edit2,
  Trash2,
  Copy,
  Star,
  Network,
  List,
  Sparkles,
  HeartHandshake,
  ShieldAlert,
  HelpCircle,
  X,
  ArrowLeft,
  ArrowRight,
  Camera,
  BookOpen,
} from 'lucide-react';

export const CharactersTab: React.FC = () => {
  const {
    activeProject,
    updateProject,
    addCharacter,
    updateCharacter,
    deleteCharacter,
    selectedCharacterId,
    setSelectedCharacterId,
    showToast,
    language,
    t,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'map'>('cards');
  const [isAddingCharacter, setIsAddingCharacter] = useState(false);
  const [characterToEdit, setCharacterToEdit] = useState<Character | null>(null);
  const [characterToDelete, setCharacterToDelete] = useState<Character | null>(null);

  // Form states for Add / Edit
  const [formName, setFormName] = useState('');
  const [formNickname, setFormNickname] = useState('');
  const [formAge, setFormAge] = useState('');
  const [formGender, setFormGender] = useState('');
  const [formOccupation, setFormOccupation] = useState('');
  const [formRole, setFormRole] = useState<CharacterRole>('Supporting');
  const [formAvatarUrl, setFormAvatarUrl] = useState('');
  const [formIllustrationId, setFormIllustrationId] = useState('');
  const [formIllustrationAlt, setFormIllustrationAlt] = useState('');
  const [formAppearance, setFormAppearance] = useState('');
  const [formPersonality, setFormPersonality] = useState('');
  const [formBackground, setFormBackground] = useState('');
  const [formGoals, setFormGoals] = useState('');
  const [formMotivation, setFormMotivation] = useState('');
  const [formConflict, setFormConflict] = useState('');
  const [formArc, setFormArc] = useState('');
  const [formStrengths, setFormStrengths] = useState('');
  const [formWeaknesses, setFormWeaknesses] = useState('');
  const [formSecrets, setFormSecrets] = useState('');
  const [formEvents, setFormEvents] = useState('');
  const [formRelationships, setFormRelationships] = useState<CharacterRelationship[]>([]);

  // Relationship adder state
  const [newRelTargetId, setNewRelTargetId] = useState('');
  const [newRelType, setNewRelType] = useState('Ally');
  const [newRelDesc, setNewRelDesc] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || characterToDelete) return;
      if (isAddingCharacter) {
        setIsAddingCharacter(false);
        setCharacterToEdit(null);
      } else if (selectedCharacterId) {
        setSelectedCharacterId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAddingCharacter, selectedCharacterId, characterToDelete, setSelectedCharacterId]);

  const characters = useMemo(
    () => activeProject?.characters || [],
    [activeProject?.characters]
  );

  const filteredCharacters = useMemo(() => {
    return characters.filter(c => {
      if (selectedRole !== 'all' && c.role !== selectedRole) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          (c.name || '').toLowerCase().includes(q) ||
          Boolean(c.nickname && c.nickname.toLowerCase().includes(q)) ||
          (c.appearance || '').toLowerCase().includes(q) ||
          (c.personality || '').toLowerCase().includes(q) ||
          Boolean(c.occupation && c.occupation.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [characters, selectedRole, searchQuery]);

  if (!activeProject) return null;

  const activeViewCharacter = characters.find(c => c.id === selectedCharacterId) || null;

  const openAddModal = () => {
    setFormName('');
    setFormNickname('');
    setFormAge('');
    setFormGender('');
    setFormOccupation('');
    setFormRole('Supporting');
    setFormAvatarUrl('');
    setFormIllustrationId('');
    setFormIllustrationAlt('');
    setFormAppearance('');
    setFormPersonality('');
    setFormBackground('');
    setFormGoals('');
    setFormMotivation('');
    setFormConflict('');
    setFormArc('');
    setFormStrengths('');
    setFormWeaknesses('');
    setFormSecrets('');
    setFormEvents('');
    setFormRelationships([]);
    setCharacterToEdit(null);
    setIsAddingCharacter(true);
  };

  const openEditModal = (c: Character) => {
    setCharacterToEdit(c);
    setFormName(c.name);
    setFormNickname(c.nickname || '');
    setFormAge(c.age || '');
    setFormGender(c.gender || '');
    setFormOccupation(c.occupation || '');
    setFormRole(c.role);
    setFormAvatarUrl(c.avatarUrl || '');
    setFormIllustrationId(c.illustrationImageId || '');
    setFormIllustrationAlt(c.illustrationAlt || '');
    setFormAppearance(c.appearance || '');
    setFormPersonality(c.personality || '');
    setFormBackground(c.background || '');
    setFormGoals(c.story?.goals || '');
    setFormMotivation(c.story?.motivation || '');
    setFormConflict(c.story?.conflict || '');
    setFormArc(c.story?.characterArc || '');
    setFormStrengths(c.story?.strengths || '');
    setFormWeaknesses(c.story?.weaknesses || '');
    setFormSecrets(c.story?.secrets || '');
    setFormEvents(c.story?.importantEvents || '');
    setFormRelationships(c.relationships || []);
    setIsAddingCharacter(true);
  };

  const handleSaveCharacter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    const charPayload: Partial<Character> = {
      name: formName.trim(),
      nickname: formNickname.trim(),
      age: formAge.trim(),
      gender: formGender.trim(),
      occupation: formOccupation.trim(),
      role: formRole,
      avatarUrl: formAvatarUrl.trim() || undefined,
      illustrationImageId: formIllustrationId.trim() || undefined,
      illustrationAlt: formIllustrationAlt.trim() || undefined,
      appearance: formAppearance.trim(),
      personality: formPersonality.trim(),
      background: formBackground.trim(),
      story: {
        goals: formGoals.trim(),
        motivation: formMotivation.trim(),
        conflict: formConflict.trim(),
        characterArc: formArc.trim(),
        strengths: formStrengths.trim(),
        weaknesses: formWeaknesses.trim(),
        secrets: formSecrets.trim(),
        importantEvents: formEvents.trim(),
      },
      relationships: formRelationships,
    };

    if (characterToEdit) {
      await updateCharacter(activeProject.id, characterToEdit.id, charPayload);
    } else {
      await addCharacter(activeProject.id, charPayload);
    }

    setIsAddingCharacter(false);
    setCharacterToEdit(null);
  };

  const handleAddRelationship = () => {
    if (!newRelTargetId) return;
    const targetChar = characters.find(c => c.id === newRelTargetId);
    if (!targetChar) return;

    const newRel: CharacterRelationship = {
      id: `rel-${Date.now()}`,
      targetCharacterId: targetChar.id,
      targetCharacterName: targetChar.name,
      type: newRelType,
      description: newRelDesc.trim(),
    };

    setFormRelationships(prev => [...prev, newRel]);
    setNewRelTargetId('');
    setNewRelDesc('');
  };

  const handleRemoveRelationship = (relId: string) => {
    setFormRelationships(prev => prev.filter(r => r.id !== relId));
  };

  const handleDuplicateCharacter = async (c: Character) => {
    await addCharacter(activeProject.id, {
      ...c,
      name: language === 'id' ? `${c.name} (Salinan)` : `${c.name} (Copy)`,
    });
  };

  // Atomic relationship mutations from the interactive visual graph
  const handleGraphCreateRelationship = async (params: {
    sourceId: string;
    targetId: string;
    type: string;
    description: string;
    mutual: boolean;
  }) => {
    const sourceChar = characters.find((c) => c.id === params.sourceId);
    const targetChar = characters.find((c) => c.id === params.targetId);
    if (!sourceChar || !targetChar || sourceChar.id === targetChar.id) return;

    const nowIso = new Date().toISOString();
    const forwardRel: CharacterRelationship = {
      id: generateStableId('rel'),
      targetCharacterId: targetChar.id,
      targetCharacterName: targetChar.name,
      type: params.type,
      description: params.description,
    };

    const reverseRel: CharacterRelationship | null = params.mutual
      ? {
          id: generateStableId('rel'),
          targetCharacterId: sourceChar.id,
          targetCharacterName: sourceChar.name,
          type: params.type,
          description: params.description,
        }
      : null;

    const nextCharacters = characters.map((c) => {
      if (c.id === sourceChar.id) {
        return {
          ...c,
          relationships: [...(c.relationships || []), forwardRel],
          updatedAt: nowIso,
        };
      }
      if (reverseRel && c.id === targetChar.id) {
        return {
          ...c,
          relationships: [...(c.relationships || []), reverseRel],
          updatedAt: nowIso,
        };
      }
      return c;
    });

    await updateProject({ ...activeProject, characters: nextCharacters });
    showToast(t('char.graphLinkCreatedToast'), 'success');
  };

  const handleGraphUpdateRelationship = async (params: {
    sourceId: string;
    relationshipId: string;
    type: string;
    description: string;
  }) => {
    const nowIso = new Date().toISOString();
    const nextCharacters = characters.map((c) => {
      if (c.id !== params.sourceId) return c;
      return {
        ...c,
        relationships: (c.relationships || []).map((rel) =>
          rel.id === params.relationshipId
            ? { ...rel, type: params.type, description: params.description }
            : rel
        ),
        updatedAt: nowIso,
      };
    });

    await updateProject({ ...activeProject, characters: nextCharacters });
    showToast(t('char.graphLinkUpdatedToast'), 'info');
  };

  const handleGraphDeleteRelationship = async (sourceId: string, relationshipId: string) => {
    const nowIso = new Date().toISOString();
    const nextCharacters = characters.map((c) => {
      if (c.id !== sourceId) return c;
      return {
        ...c,
        relationships: (c.relationships || []).filter((rel) => rel.id !== relationshipId),
        updatedAt: nowIso,
      };
    });

    await updateProject({ ...activeProject, characters: nextCharacters });
    showToast(t('char.graphLinkRemovedToast'), 'info');
  };

  return (
    <div className="space-y-6">
      {/* Character Tab Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-5 rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
        <div>
          <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
            {t('char.title')}
          </h3>
          <p className="text-xs text-neutral-500 mt-0.5">
            {t('char.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* View mode switcher (Cards vs Interactive Relationship Graph) */}
          <div className="inline-flex items-center bg-neutral-100 dark:bg-neutral-800 p-1 rounded-lg border border-neutral-200/80 dark:border-neutral-700/80">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                viewMode === 'cards'
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-xs'
                  : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
              title={t('char.cardsView')}
            >
              <List className="w-3.5 h-3.5" />
              <span>{t('char.cardsTabLabel')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                viewMode === 'map'
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-xs'
                  : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
              title={t('char.mapView')}
            >
              <Network className="w-3.5 h-3.5" />
              <span>{t('char.graphTabLabel')}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 hover:bg-neutral-800 rounded-lg transition-colors shadow-xs whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('char.addCharacter')}</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-neutral-900 p-3.5 rounded-xl border border-neutral-200/80 dark:border-neutral-800 text-xs">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('char.searchPlaceholder')}
            className="w-full pl-8 pr-3 py-1.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 focus:outline-hidden"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-neutral-400">{t('char.role')}</span>
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="px-2.5 py-1.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-neutral-800 dark:text-neutral-200 focus:outline-hidden"
          >
            <option value="all">{t('char.allRoles')}</option>
            <option value="Protagonist">{translateRole(language, 'Protagonist')}</option>
            <option value="Antagonist">{translateRole(language, 'Antagonist')}</option>
            <option value="Supporting">{translateRole(language, 'Supporting')}</option>
            <option value="Minor">{translateRole(language, 'Minor')}</option>
            <option value="Mentor">{translateRole(language, 'Mentor')}</option>
          </select>
        </div>
      </div>

      {/* Interactive Character Relationship Node Graph View */}
      {viewMode === 'map' && (
        <CharacterRelationshipGraph
          projectId={activeProject.id}
          characters={filteredCharacters}
          onCreateRelationship={handleGraphCreateRelationship}
          onUpdateRelationship={handleGraphUpdateRelationship}
          onDeleteRelationship={handleGraphDeleteRelationship}
          onViewCharacter={(charId) => setSelectedCharacterId(charId)}
          onEditCharacter={openEditModal}
          onAddCharacter={openAddModal}
          language={language}
          t={t}
        />
      )}

      {/* Character Cards View */}
      {viewMode === 'cards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredCharacters.map((character) => (
            <div
              key={character.id}
              className="flex flex-col justify-between rounded-xl border border-neutral-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 shadow-xs hover:border-neutral-300 dark:hover:border-neutral-700 transition-all group"
            >
              <div>
                {/* Character Header */}
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-start gap-3">
                    <div
                      className="cursor-pointer"
                      onClick={() => setSelectedCharacterId(character.id)}
                    >
                      <CharacterAvatar
                        name={character.name}
                        avatarUrl={character.avatarUrl}
                        altText={character.illustrationAlt}
                        role={character.role}
                        size="md"
                      />
                    </div>
                    <div>
                      <h4
                        onClick={() => setSelectedCharacterId(character.id)}
                        className="text-base font-semibold text-neutral-900 dark:text-neutral-50 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors cursor-pointer"
                      >
                        {character.name}
                      </h4>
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

                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 shrink-0">
                    {character.occupation || t('char.castDefault')}
                  </span>
                </div>

                {/* Appearance & Personality */}
                <div className="space-y-2 text-xs text-neutral-600 dark:text-neutral-400 my-3">
                  {character.appearance && (
                    <p className="line-clamp-2">
                      <span className="font-semibold text-neutral-700 dark:text-neutral-300">{t('char.look')}</span> {character.appearance}
                    </p>
                  )}
                  {character.story?.goals && (
                    <p className="line-clamp-2">
                      <span className="font-semibold text-neutral-700 dark:text-neutral-300">{t('char.goal')}</span> {character.story.goals}
                    </p>
                  )}
                </div>

                {/* Relationships Summary */}
                {character.relationships && character.relationships.length > 0 && (
                  <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800/80">
                    <span className="text-[11px] font-semibold text-neutral-400 uppercase tracking-wider block mb-1">
                      {t('char.keyTies')} ({character.relationships.length})
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {character.relationships.map(rel => (
                        <span
                          key={rel.id}
                          className="text-[11px] text-neutral-600 dark:text-neutral-400 bg-neutral-100 dark:bg-neutral-800 px-2 py-0.5 rounded"
                          title={rel.description}
                        >
                          {rel.targetCharacterName} ({translateRelationshipType(language, rel.type)})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-4 mt-3 border-t border-neutral-100 dark:border-neutral-800 text-xs">
                <span className="text-[11px] text-neutral-400">
                  {character.relationships?.length || 0} {t('char.tiesLogged')}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleDuplicateCharacter(character)}
                    className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
                    title={t('char.duplicateTooltip')}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setCharacterToDelete(character)}
                    className="p-1.5 text-neutral-400 hover:text-rose-600"
                    title={t('char.deleteTooltip')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => openEditModal(character)}
                    className="ml-1 px-3 py-1 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 rounded-md font-medium text-xs hover:bg-neutral-800"
                  >
                    {t('char.editSheet')}
                  </button>
                </div>
              </div>
            </div>
          ))}

          {filteredCharacters.length === 0 && (
            <div className="col-span-full py-12 text-center rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-8">
              <Users className="w-10 h-10 mx-auto text-neutral-400 mb-2" />
              <h4 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                {t('char.noCharactersTitle')}
              </h4>
              <p className="text-xs text-neutral-500 max-w-sm mx-auto mb-4">
                {t('char.noCharactersDesc')}
              </p>
              <button
                onClick={openAddModal}
                className="px-4 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800"
              >
                {t('char.createCharacter')}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Character Sheet Full Modal */}
      {isAddingCharacter && (
        <div
          onClick={() => { setIsAddingCharacter(false); setCharacterToEdit(null); }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl overflow-hidden my-8 max-h-[85vh] flex flex-col"
            role="dialog"
            aria-modal="true"
            aria-label={characterToEdit ? `${t('char.editModalTitle')}: ${characterToEdit.name}` : t('char.createModalTitle')}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 dark:border-neutral-800">
              <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                {characterToEdit ? `${t('char.editModalTitle')}: ${characterToEdit.name}` : t('char.createModalTitle')}
              </h3>
              <button
                type="button"
                onClick={() => { setIsAddingCharacter(false); setCharacterToEdit(null); }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors shrink-0"
                aria-label={t('common.close')}
              >
                <X className="w-4 h-4" />
                <span>{t('common.close')}</span>
              </button>
            </div>

            <form onSubmit={handleSaveCharacter} className="p-6 space-y-6 overflow-y-auto flex-1">
              {/* Section 1: Basic Profile */}
              <div>
                <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block mb-3">
                  {t('char.sec1')}
                </span>

                {/* Character Illustration Upload */}
                <div className="mb-4 p-4 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-800/30">
                  <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider block mb-1">
                    {t('char.portraitLabel')}
                  </label>
                  <p className="text-[11px] text-neutral-500 mb-2">
                    {t('char.portraitHint')}
                  </p>
                  <ImageUpload
                    currentImageUrl={formAvatarUrl}
                    currentImageId={formIllustrationId}
                    defaultAltText={formName ? `${formName} portrait` : 'Character portrait'}
                    entityType="character_illustration"
                    aspectRatioLabel={t('char.portraitRatio')}
                    enableCropping={true}
                    onImageChange={(img) => {
                      setFormAvatarUrl(img?.url || '');
                      setFormIllustrationId(img?.id || '');
                      setFormIllustrationAlt(img?.altText || '');
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                      {t('char.fullName')}
                    </label>
                    <input
                      type="text"
                      required
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder={language === 'id' ? 'cth. Aditama' : 'e.g. Aditama'}
                      className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                      {t('char.roleInStory')}
                    </label>
                    <select
                      value={formRole}
                      onChange={(e) => setFormRole(e.target.value as CharacterRole)}
                      className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                    >
                      <option value="Protagonist">{translateRole(language, 'Protagonist')}</option>
                      <option value="Antagonist">{translateRole(language, 'Antagonist')}</option>
                      <option value="Supporting">{translateRole(language, 'Supporting')}</option>
                      <option value="Minor">{translateRole(language, 'Minor')}</option>
                      <option value="Mentor">{translateRole(language, 'Mentor')}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                  <div>
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                      {t('char.nickname')}
                    </label>
                    <input
                      type="text"
                      value={formNickname}
                      onChange={(e) => setFormNickname(e.target.value)}
                      placeholder={language === 'id' ? 'cth. Bayangan Brantas' : 'e.g. The Ghost of Brantas'}
                      className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                      {t('char.ageGender')}
                    </label>
                    <input
                      type="text"
                      value={formAge}
                      onChange={(e) => setFormAge(e.target.value)}
                      placeholder={language === 'id' ? '32 / Laki-laki' : '32 / Male'}
                      className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                      {t('char.occupation')}
                    </label>
                    <input
                      type="text"
                      value={formOccupation}
                      onChange={(e) => setFormOccupation(e.target.value)}
                      placeholder={language === 'id' ? 'Telik Sandi Kerajaan' : 'Royal Spymaster'}
                      className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              {/* Section 2: Appearance & Personality */}
              <div>
                <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block mb-3">
                  {t('char.sec2')}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                      {t('char.appearance')}
                    </label>
                    <textarea
                      rows={2}
                      value={formAppearance}
                      onChange={(e) => setFormAppearance(e.target.value)}
                      placeholder={t('char.appearancePlaceholder')}
                      className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg resize-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                      {t('char.personality')}
                    </label>
                    <textarea
                      rows={2}
                      value={formPersonality}
                      onChange={(e) => setFormPersonality(e.target.value)}
                      placeholder={t('char.personalityPlaceholder')}
                      className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg resize-none"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Story Arc & Conflict */}
              <div>
                <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block mb-3">
                  {t('char.sec3')}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                      {t('char.goalsMotivation')}
                    </label>
                    <textarea
                      rows={2}
                      value={formGoals}
                      onChange={(e) => setFormGoals(e.target.value)}
                      placeholder={t('char.goalsPlaceholder')}
                      className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg resize-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                      {t('char.conflictLabel')}
                    </label>
                    <textarea
                      rows={2}
                      value={formConflict}
                      onChange={(e) => setFormConflict(e.target.value)}
                      placeholder={t('char.conflictPlaceholder')}
                      className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg resize-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  <div>
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                      {t('char.arcLabel')}
                    </label>
                    <input
                      type="text"
                      value={formArc}
                      onChange={(e) => setFormArc(e.target.value)}
                      placeholder={t('char.arcPlaceholder')}
                      className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-neutral-700 dark:text-neutral-300 block mb-1">
                      {t('char.secretsLabel')}
                    </label>
                    <input
                      type="text"
                      value={formSecrets}
                      onChange={(e) => setFormSecrets(e.target.value)}
                      placeholder={t('char.secretsPlaceholder')}
                      className="w-full px-3 py-1.5 text-xs bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg"
                    />
                  </div>
                </div>
              </div>

              {/* Section 4: Relationships */}
              <div>
                <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block mb-2">
                  {t('char.sec4')}
                </span>

                <div className="space-y-2 mb-3">
                  {formRelationships.map(rel => (
                    <div
                      key={rel.id}
                      className="flex items-center justify-between p-2 rounded bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{rel.targetCharacterName}</span>
                        <span className="px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-neutral-700 text-[10px]">
                          {rel.type}
                        </span>
                        {rel.description && <span className="text-neutral-500 italic">· {rel.description}</span>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveRelationship(rel.id)}
                        className="text-neutral-400 hover:text-rose-500"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Add relationship formlet */}
                <div className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50/50 dark:bg-neutral-800/40 grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <select
                    value={newRelTargetId}
                    onChange={(e) => setNewRelTargetId(e.target.value)}
                    className="sm:col-span-1 px-2 py-1 text-xs border rounded bg-white dark:bg-neutral-900"
                  >
                    <option value="">{t('char.linkCharacter')}</option>
                    {characters.filter(c => c.id !== characterToEdit?.id).map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    list="easywrite-rel-types"
                    placeholder={t('char.relTypePlaceholder')}
                    value={newRelType}
                    onChange={(e) => setNewRelType(e.target.value)}
                    className="px-2 py-1 text-xs border rounded bg-white dark:bg-neutral-900"
                  />
                  <datalist id="easywrite-rel-types">
                    {DEFINED_RELATIONSHIP_TYPES.map((def) => (
                      <option key={def.id} value={def.id}>
                        {t(def.labelKey)}
                      </option>
                    ))}
                  </datalist>
                  <input
                    type="text"
                    placeholder={t('char.relDescPlaceholder')}
                    value={newRelDesc}
                    onChange={(e) => setNewRelDesc(e.target.value)}
                    className="px-2 py-1 text-xs border rounded bg-white dark:bg-neutral-900"
                  />
                  <button
                    type="button"
                    onClick={handleAddRelationship}
                    disabled={!newRelTargetId}
                    className="px-3 py-1 text-xs bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 rounded font-medium disabled:opacity-40"
                  >
                    {t('char.addTie')}
                  </button>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex justify-end items-center gap-3 pt-4 border-t border-neutral-100 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setIsAddingCharacter(false)}
                  className="px-4 py-2 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 rounded-lg"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800"
                >
                  {characterToEdit ? t('common.saveChanges') : t('char.createCharacter')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Character Profile Sheet Modal (Requirement 1.2) */}
      {activeViewCharacter && !isAddingCharacter && (
        <div
          onClick={() => setSelectedCharacterId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl overflow-hidden my-8 max-h-[88vh] flex flex-col"
            role="dialog"
            aria-modal="true"
            aria-label={`Character profile for ${activeViewCharacter.name}`}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center gap-3">
                <CharacterAvatar
                  name={activeViewCharacter.name}
                  avatarUrl={activeViewCharacter.avatarUrl}
                  altText={activeViewCharacter.illustrationAlt}
                  role={activeViewCharacter.role}
                  size="md"
                />
                <div>
                  <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100 flex items-center gap-2">
                    <span>{activeViewCharacter.name}</span>
                    {activeViewCharacter.nickname && (
                      <span className="text-xs text-neutral-400 font-normal italic">
                        "{activeViewCharacter.nickname}"
                      </span>
                    )}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-neutral-500 mt-0.5">
                    <span className="font-medium text-amber-700 dark:text-amber-400">{translateRole(language, activeViewCharacter.role)}</span>
                    <span>·</span>
                    <span>{activeViewCharacter.occupation || t('char.castMember')}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(activeViewCharacter)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>{t('char.editSheet')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCharacterId(null)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-lg transition-colors"
                  aria-label={t('common.close')}
                >
                  <X className="w-4 h-4" />
                  <span className="hidden sm:inline">{t('common.close')}</span>
                </button>
              </div>
            </div>

            {/* Profile Content */}
            <div className="p-6 space-y-6 overflow-y-auto flex-1 text-xs">
              {/* Illustration and Basic Info Hero */}
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 p-4 rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/30">
                <div className="shrink-0 flex flex-col items-center gap-2">
                  <CharacterAvatar
                    name={activeViewCharacter.name}
                    avatarUrl={activeViewCharacter.avatarUrl}
                    altText={activeViewCharacter.illustrationAlt}
                    role={activeViewCharacter.role}
                    size="xl"
                    className="w-28 h-28 text-2xl shadow-md rounded-2xl"
                  />
                  <button
                    type="button"
                    onClick={() => openEditModal(activeViewCharacter)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-400 hover:underline"
                  >
                    <Camera className="w-3 h-3" />
                    <span>{activeViewCharacter.avatarUrl ? t('char.changeImage') : t('char.uploadImage')}</span>
                  </button>
                </div>

                <div className="flex-1 min-w-0 space-y-3">
                  <div>
                    <span className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wider block mb-1">
                      {t('char.basicProfile')}
                    </span>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-neutral-400 block text-[11px]">{t('char.ageGender')}:</span>
                        <span className="font-medium text-neutral-800 dark:text-neutral-200">
                          {activeViewCharacter.age || '—'} {activeViewCharacter.gender ? `/ ${activeViewCharacter.gender}` : ''}
                        </span>
                      </div>
                      <div>
                        <span className="text-neutral-400 block text-[11px]">{t('char.occupation')}:</span>
                        <span className="font-medium text-neutral-800 dark:text-neutral-200">
                          {activeViewCharacter.occupation || '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-neutral-400 block text-[11px]">{t('char.role')}</span>
                        <span className="font-medium text-neutral-800 dark:text-neutral-200">
                          {translateRole(language, activeViewCharacter.role)}
                        </span>
                      </div>
                      <div>
                        <span className="text-neutral-400 block text-[11px]">{t('char.keyRelationships')}</span>
                        <span className="font-medium text-neutral-800 dark:text-neutral-200">
                          {activeViewCharacter.relationships?.length || 0} {t('char.tiesLogged')}
                        </span>
                      </div>
                    </div>
                  </div>

                  {activeViewCharacter.appearance && (
                    <div className="pt-2 border-t border-neutral-200/60 dark:border-neutral-700/60">
                      <span className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wider block mb-0.5">
                        {t('char.appearance')}
                      </span>
                      <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed">
                        {activeViewCharacter.appearance}
                      </p>
                    </div>
                  )}

                  {activeViewCharacter.personality && (
                    <div className="pt-2 border-t border-neutral-200/60 dark:border-neutral-700/60">
                      <span className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wider block mb-0.5">
                        {t('char.personality')}
                      </span>
                      <p className="text-neutral-700 dark:text-neutral-300 leading-relaxed">
                        {activeViewCharacter.personality}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Narrative Arc & Motivations */}
              <div className="space-y-3">
                <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block">
                  {t('char.narrativeArcConflicts')}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
                    <span className="font-semibold text-neutral-800 dark:text-neutral-200 block mb-1">
                      {t('char.goalsHeading')}
                    </span>
                    <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      {activeViewCharacter.story?.goals || t('char.noGoalEntered')}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
                    <span className="font-semibold text-neutral-800 dark:text-neutral-200 block mb-1">
                      {t('char.conflictHeading')}
                    </span>
                    <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      {activeViewCharacter.story?.conflict || t('char.noConflictEntered')}
                    </p>
                  </div>
                </div>

                {activeViewCharacter.story?.characterArc && (
                  <div className="p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
                    <span className="font-semibold text-neutral-800 dark:text-neutral-200 block mb-1">
                      {t('char.arcLabel')}
                    </span>
                    <p className="text-neutral-600 dark:text-neutral-400 leading-relaxed">
                      {activeViewCharacter.story.characterArc}
                    </p>
                  </div>
                )}

                {activeViewCharacter.story?.secrets && (
                  <div className="p-3.5 rounded-lg border border-rose-200/80 dark:border-rose-900/40 bg-rose-50/30 dark:bg-rose-950/20">
                    <span className="font-semibold text-rose-800 dark:text-rose-300 block mb-1">
                      {t('char.secretsLabel')}
                    </span>
                    <p className="text-rose-900/80 dark:text-rose-300/80 leading-relaxed">
                      {activeViewCharacter.story.secrets}
                    </p>
                  </div>
                )}
              </div>

              {/* Relationships */}
              <div className="space-y-3">
                <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider block">
                  {t('char.tiesHeading')} ({activeViewCharacter.relationships?.length || 0})
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(activeViewCharacter.relationships || []).map((rel) => (
                    <div
                      key={rel.id}
                      className="p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-800/40 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                          {rel.targetCharacterName}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-300">
                          {rel.type}
                        </span>
                      </div>
                      {rel.description && (
                        <p className="text-neutral-500 text-[11px] leading-relaxed">
                          {rel.description}
                        </p>
                      )}
                    </div>
                  ))}
                  {(!activeViewCharacter.relationships || activeViewCharacter.relationships.length === 0) && (
                    <div className="col-span-full p-4 text-center text-neutral-400 border border-neutral-200 dark:border-neutral-800 rounded-lg">
                      {t('char.noRelsForChar')}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between px-6 py-4 border-t border-neutral-100 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/20">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDuplicateCharacter(activeViewCharacter)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{t('common.duplicate')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCharacterToDelete(activeViewCharacter)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t('common.delete')}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditModal(activeViewCharacter)}
                  className="px-4 py-2 text-xs font-semibold text-white bg-neutral-900 dark:bg-neutral-100 dark:text-neutral-900 rounded-lg hover:bg-neutral-800"
                >
                  {t('char.editProfile')}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCharacterId(null)}
                  className="px-4 py-2 text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 rounded-lg"
                >
                  {t('common.close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Character Confirmation Modal */}
      <ConfirmModal
        isOpen={!!characterToDelete}
        title={t('char.removeTitle')}
        message={
          language === 'id'
            ? `Apakah Anda yakin ingin menghapus "${characterToDelete?.name}"? Seluruh hubungan dan lembar profilnya akan ikut terhapus.`
            : `Are you sure you want to remove "${characterToDelete?.name}"? Their relationships and profile sheet will be deleted.`
        }
        confirmLabel={t('char.removeConfirm')}
        isDestructive={true}
        onConfirm={() => {
          if (characterToDelete) {
            deleteCharacter(activeProject.id, characterToDelete.id);
            setCharacterToDelete(null);
          }
        }}
        onCancel={() => setCharacterToDelete(null)}
      />
    </div>
  );
};
