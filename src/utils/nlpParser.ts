import type { Project, AutoInputParseResult, ProjectStatus, ChapterStatus, CharacterRole } from '../types/index.js';
import { recalculateProjectProgress } from './completeness.js';
import { type AppLanguage, getLocaleForLanguage, translateRole, translateStatus } from './i18n.js';

/**
 * Intelligent natural-language parser for writer activity updates (English & Bahasa Indonesia).
 */
export function parseAutomaticInput(
  rawInput: string,
  projects: Project[],
  activeProjectId?: string | null,
  lang: AppLanguage = 'en'
): AutoInputParseResult {
  const isId = lang === 'id';
  const locale = getLocaleForLanguage(lang);
  const text = rawInput.trim();
  const lower = text.toLowerCase();

  // 1. Identify Target Project
  let matchedProject: Project | null = null;
  let confidence = 0.5;

  // Check exact project title in input
  for (const proj of projects) {
    if (lower.includes(proj.title.toLowerCase())) {
      matchedProject = proj;
      confidence = 0.95;
      break;
    }
  }

  // Check partial/word match if no exact match
  if (!matchedProject) {
    for (const proj of projects) {
      const words = proj.title.toLowerCase().split(/\s+/).filter(w => w.length > 3);
      for (const w of words) {
        if (lower.includes(w)) {
          matchedProject = proj;
          confidence = 0.75;
          break;
        }
      }
      if (matchedProject) break;
    }
  }

  // Fallback to active project if available
  if (!matchedProject && activeProjectId) {
    matchedProject = projects.find(p => p.id === activeProjectId) || null;
    if (matchedProject) {
      confidence = 0.65;
    }
  }

  // Fallback to most recently updated project
  if (!matchedProject && projects.length > 0) {
    matchedProject = [...projects].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0];
    confidence = 0.45;
  }

  // 2. Extract Word Count (supports EN & ID formats like 1,250 words / 1.250 kata)
  let wordsAdded = 0;
  const wordRegex = /(?:wrote|added|menulis|tulis|tambah|menambahkan|\+)?\s*(?:approximately|approx|about|sekitar|kurang lebih)?\s*([0-9]{1,3}(?:[.,][0-9]{3})+|[0-9]+)\s*(?:words|word|kata|w\b)/i;
  const wordMatch = text.match(wordRegex);
  if (wordMatch && wordMatch[1]) {
    wordsAdded = parseInt(wordMatch[1].replace(/[.,]/g, ''), 10);
  }

  // 3. Extract Chapter Number (Chapter / Ch / Bab)
  let targetChapterNumber: number | undefined;
  const chapterRegex = /(?:chapter|ch\.?|chap\.?|bab)\s*([0-9]+)/i;
  const chapterMatch = text.match(chapterRegex);
  if (chapterMatch && chapterMatch[1]) {
    targetChapterNumber = parseInt(chapterMatch[1], 10);
  }

  // 4. Determine Action Type & Details
  let actionType: AutoInputParseResult['actionType'] = 'general_note';
  let summary = isId ? 'Mencatat pembaruan menulis' : 'Recorded writing update';
  let newStatus: ProjectStatus | ChapterStatus | undefined;
  let characterData: AutoInputParseResult['characterData'] | undefined;
  const changesDescription: string[] = [];

  // Check Character creation/update
  const charKeywords = [
    'character',
    'antagonist',
    'protagonist',
    'villain',
    'hero',
    'supporting character',
    'karakter',
    'antagonis',
    'protagonis',
    'tokoh',
    'mentor',
  ];
  const isCharacterRelated = charKeywords.some(k => lower.includes(k));

  if (isCharacterRelated) {
    actionType = 'character_create';
    let role: CharacterRole = 'Supporting';
    if (lower.includes('antagonist') || lower.includes('antagonis') || lower.includes('villain')) role = 'Antagonist';
    else if (lower.includes('protagonist') || lower.includes('protagonis') || lower.includes('main character') || lower.includes('tokoh utama') || lower.includes('hero')) role = 'Protagonist';
    else if (lower.includes('mentor')) role = 'Mentor';

    let charName = isId ? 'Karakter Baru' : 'New Character';
    const nameMatch = text.match(/(?:sheet for|lembar karakter untuk|karakter untuk|bernama|named|character|antagonist|protagonist|karakter|antagonis|protagonis|tokoh)\s+([A-Z][a-zA-Z0-9_\s]{1,20})/);
    if (nameMatch && nameMatch[1]) {
      charName = nameMatch[1].replace(/[.,!?]+$/, '').trim();
    } else {
      const words = text.split(/\s+/);
      const capWord = words.find(w => /^[A-Z][a-z]+$/.test(w) && !['Chapter', 'Bab', 'Project', 'Proyek', 'Saya', 'I', 'The', 'A', 'Ubah', 'Menambahkan'].includes(w));
      if (capWord) charName = capWord;
    }

    characterData = {
      name: charName,
      role,
      description: text,
    };
    summary = isId ? `Memperbarui karakter ${charName}` : `Updated character ${charName}`;
    changesDescription.push(
      isId
        ? `Profil karakter diperbarui: ${charName} (${translateRole(lang, role)})`
        : `Character profile updated: ${charName} (${role})`
    );
  }
  // Check Chapter completion or progress
  else if (targetChapterNumber !== undefined) {
    const isCompleted = /(?:finish|finished|complete|completed|done|wrap|wrapped|selesai|menyelesaikan|tuntas|rampung)/i.test(text);
    const isRevised = /(?:revise|revised|revising|edit|edited|polish|polished|revisi|merevisi|sunting|menyunting)/i.test(text);

    if (isCompleted) {
      actionType = 'chapter_completion';
      newStatus = 'Draft complete';
      summary = isId ? `Bab ${targetChapterNumber} selesai` : `Chapter ${targetChapterNumber} completed`;
      changesDescription.push(
        isId
          ? `Bab ${targetChapterNumber} ditandai sebagai draf selesai`
          : `Chapter ${targetChapterNumber} marked as completed`
      );
    } else if (isRevised) {
      actionType = 'revision';
      newStatus = 'Revising';
      summary = isId ? `Merevisi Bab ${targetChapterNumber}` : `Revised Chapter ${targetChapterNumber}`;
      changesDescription.push(
        isId
          ? `Bab ${targetChapterNumber} dipindahkan ke tahap revisi`
          : `Chapter ${targetChapterNumber} moved to revision`
      );
    } else {
      actionType = 'word_count';
      summary = isId ? `Progres pada Bab ${targetChapterNumber}` : `Progress on Chapter ${targetChapterNumber}`;
      changesDescription.push(
        isId
          ? `Memperbarui Bab ${targetChapterNumber}`
          : `Updated Chapter ${targetChapterNumber}`
      );
    }
  }
  // Check project status change
  else if (
    lower.includes('status') ||
    lower.includes('revising') ||
    lower.includes('revisi') ||
    lower.includes('drafting') ||
    lower.includes('completed') ||
    lower.includes('ditunda')
  ) {
    actionType = 'status_change';
    if (lower.includes('revising') || lower.includes('revisi')) newStatus = 'Revising';
    else if (lower.includes('drafting') || lower.includes('draf')) newStatus = 'Drafting';
    else if (lower.includes('completed') || lower.includes('finished') || lower.includes('selesai')) newStatus = 'Completed';
    else if (lower.includes('planning') || lower.includes('perencanaan')) newStatus = 'Planning';
    else if (lower.includes('on hold') || lower.includes('ditunda')) newStatus = 'On Hold';

    if (newStatus) {
      const displayStatus = translateStatus(lang, newStatus);
      summary = isId ? `Mengubah status menjadi ${displayStatus}` : `Changed status to ${newStatus}`;
      changesDescription.push(
        isId
          ? `Status proyek diubah menjadi ${displayStatus}`
          : `Project status changed to ${newStatus}`
      );
    }
  }
  // Check pure word count addition
  else if (wordsAdded > 0) {
    actionType = 'word_count';
    summary = isId
      ? `Menambahkan ${wordsAdded.toLocaleString(locale)} kata`
      : `Added ${wordsAdded.toLocaleString(locale)} words`;
  }

  if (wordsAdded > 0) {
    changesDescription.push(
      isId
        ? `+${wordsAdded.toLocaleString(locale)} kata ditambahkan ke naskah`
        : `+${wordsAdded.toLocaleString(locale)} words added to manuscript`
    );
  }

  // 5. Calculate Simulated Progress Delta
  let projectedProgressDelta = 0;
  if (matchedProject) {
    const simulated: Project = JSON.parse(JSON.stringify(matchedProject));
    if (wordsAdded > 0) {
      simulated.currentWordCount += wordsAdded;
    }
    if (targetChapterNumber !== undefined && simulated.chapters) {
      const ch = simulated.chapters.find(c => c.chapterNumber === targetChapterNumber);
      if (ch) {
        if (wordsAdded > 0) ch.wordCount += wordsAdded;
        if (newStatus) ch.status = newStatus as ChapterStatus;
        if (newStatus === 'Draft complete') ch.completionPercentage = 100;
      }
    }
    const recalculated = recalculateProjectProgress(simulated);
    projectedProgressDelta = recalculated.overallCompleteness - matchedProject.overallCompleteness;

    if (projectedProgressDelta !== 0) {
      changesDescription.push(
        isId
          ? `Total kelengkapan: ${matchedProject.overallCompleteness}% → ${recalculated.overallCompleteness}% (+${projectedProgressDelta}%)`
          : `Overall completeness: ${matchedProject.overallCompleteness}% → ${recalculated.overallCompleteness}% (+${projectedProgressDelta}%)`
      );
    }
  }

  return {
    detectedProjectId: matchedProject ? matchedProject.id : null,
    detectedProjectTitle: matchedProject ? matchedProject.title : null,
    confidence,
    actionType,
    summary,
    wordsAdded,
    targetChapterNumber,
    newStatus,
    characterData,
    noteContent: text,
    projectedProgressDelta,
    changesDescription,
  };
}
