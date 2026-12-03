import type { Project, ProjectComponent } from '../types/index.js';

/**
 * Counts words in any draft text string accurately.
 */
export function countWords(text?: string): number {
  if (!text) return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

/**
 * Calculates the exact percentage of an achieved value relative to a goal.
 * Preserves decimal precision (up to 2 decimals when < 1%, 1 decimal otherwise)
 * so progress bars reflect exact goal achievement rather than coarse rounded integers.
 */
export function calculateExactPercentage(
  achieved: number,
  goal: number,
  options?: { capAt100?: boolean }
): number {
  if (!Number.isFinite(achieved) || !Number.isFinite(goal) || goal <= 0 || achieved <= 0) {
    return 0;
  }
  const raw = (achieved / goal) * 100;
  const bounded = options?.capAt100 ? Math.min(100, raw) : raw;
  if (bounded > 0 && bounded < 1) {
    return Number(bounded.toFixed(2));
  }
  return Number(bounded.toFixed(1));
}

/**
 * Formats a percentage cleanly (e.g. 50 -> "50%", 62.9 -> "62.9%", 0.28 -> "0.28%").
 */
export function formatPercentage(percentage: number): string {
  if (!Number.isFinite(percentage) || percentage <= 0) return '0%';
  if (Number.isInteger(percentage)) return `${percentage}%`;
  if (percentage < 1) return `${Number(percentage.toFixed(2))}%`;
  return `${Number(percentage.toFixed(1))}%`;
}

/**
 * Calculates a single component's derived completion percentage based on project data.
 */
export function calculateComponentCompletion(
  component: ProjectComponent,
  project: Partial<Project>
): number {
  const chapters = project.chapters || [];
  const targetWordCount = project.targetWordCount || 0;
  const currentWordCount = project.currentWordCount || 0;
  const characters = project.characters || [];
  const worldbuilding = project.worldbuilding || [];

  switch (component.key) {
    case 'concept':
      // Based on title, description, premise, genre presence
      if (project.title && project.description && project.genre) {
        return component.completionPercentage > 0 ? component.completionPercentage : 100;
      }
      return 50;

    case 'synopsis':
      // Manual/status controlled or based on notes/summary
      return component.completionPercentage;

    case 'characters':
      // Derived from character roster: each well-filled character contributes
      if (characters.length === 0) return 0;
      const characterScores = characters.map(c => {
        let score = 20; // base for existing
        if (c.role) score += 20;
        if (c.appearance && c.personality) score += 20;
        if (c.story?.goals && c.story?.conflict) score += 20;
        if (c.relationships?.length > 0) score += 20;
        return score;
      });
      const avgCharScore = characterScores.reduce((a, b) => a + b, 0) / characterScores.length;
      return Math.min(100, Number(avgCharScore.toFixed(1)));

    case 'worldbuilding':
      // Worldbuilding entries count & depth
      if (worldbuilding.length === 0) return component.completionPercentage;
      const wbScore = Math.min(100, worldbuilding.length * 20);
      return Math.max(component.completionPercentage, wbScore);

    case 'plot':
    case 'outline': {
      // Based on plot outline, plot breakdown beats linked/completed, and outlined chapters
      const plotPoints = project.plotPoints || [];
      const hasPlotOutline = Boolean(project.plotOutline && project.plotOutline.trim().length > 0);
      let plotScore = 0;

      if (hasPlotOutline || plotPoints.length > 0) {
        const outlinePart = hasPlotOutline ? 25 : 0;
        const beatPart =
          plotPoints.length > 0
            ? Math.min(
                75,
                calculateExactPercentage(
                  plotPoints.filter(
                    (bp) =>
                      Boolean(bp.linkedChapterId) ||
                      bp.status === 'Linked' ||
                      bp.status === 'Drafted' ||
                      bp.status === 'Complete'
                  ).length,
                  plotPoints.length,
                  { capAt100: true }
                ) * 0.75
              )
            : 0;
        plotScore = Math.min(100, Number((outlinePart + beatPart).toFixed(1)));
      }

      if (chapters.length === 0) {
        return Math.max(component.completionPercentage, plotScore);
      }

      const outlinedCount = chapters.filter(c =>
        ['Outlined', 'Drafting', 'Draft complete', 'Revising', 'Final'].includes(c.status)
      ).length;
      const chapterOutlineScore = calculateExactPercentage(outlinedCount, Math.max(chapters.length, 1), {
        capAt100: true,
      });

      return plotScore > 0
        ? Number(((chapterOutlineScore + plotScore) / 2).toFixed(1))
        : chapterOutlineScore;
    }

    case 'draft':
      // Draft progress reflects exact achieved word goal (and completed chapters if tracked)
      if (targetWordCount > 0) {
        return calculateExactPercentage(currentWordCount, targetWordCount, { capAt100: true });
      }
      return component.completionPercentage;

    case 'revision':
      // Based on chapters revised or final
      if (chapters.length === 0) return component.completionPercentage;
      const revisedCount = chapters.filter(c => ['Revising', 'Final'].includes(c.status)).length;
      return calculateExactPercentage(revisedCount, Math.max(chapters.length, 1), { capAt100: true });

    case 'finalization':
      // Chapters in Final status
      if (chapters.length === 0) return component.completionPercentage;
      const finalCount = chapters.filter(c => c.status === 'Final').length;
      return calculateExactPercentage(finalCount, Math.max(chapters.length, 1), { capAt100: true });

    default:
      return component.completionPercentage;
  }
}

/**
 * Calculates overall project completeness strictly as a weighted sum of components.
 * UX RULE: The user should NEVER manually update overall completeness.
 */
export function calculateOverallCompleteness(components: ProjectComponent[]): number {
  if (!components || components.length === 0) return 0;

  const totalWeight = components.reduce((sum, c) => sum + (c.weight || 0), 0);
  if (totalWeight === 0) return 0;

  const weightedSum = components.reduce((sum, c) => {
    return sum + ((c.weight || 0) * (c.completionPercentage || 0));
  }, 0);

  return Math.min(100, Math.max(0, Number((weightedSum / totalWeight).toFixed(1))));
}

/**
 * Recomputes all chapters' exact percentages, components, and total completeness for a project.
 */
export function recalculateProjectProgress(project: Project): Project {
  const normalizedChapters = (project.chapters || []).map((ch) => {
    const hasDraftText = typeof ch.content === 'string' && ch.content.trim().length > 0;
    const effectiveChapterWords = hasDraftText
      ? countWords(ch.content)
      : Math.max(0, Number(ch.wordCount) || 0);
    const exactPct = calculateExactPercentage(effectiveChapterWords, ch.targetWordCount || 0);
    return {
      ...ch,
      wordCount: effectiveChapterWords,
      savedWordCount: effectiveChapterWords,
      completionPercentage: exactPct,
    };
  });

  const chapterWordSum = normalizedChapters.reduce((acc, ch) => acc + (ch.wordCount || 0), 0);
  const allNonEmptyChaptersHaveProse =
    normalizedChapters.some((ch) => (ch.content || '').trim().length > 0) &&
    normalizedChapters.every((ch) => (ch.wordCount || 0) === 0 || (ch.content || '').trim().length > 0);
  const effectiveWordCount =
    allNonEmptyChaptersHaveProse && Number(project.currentWordCount || 0) === chapterWordSum
      ? chapterWordSum
      : Math.max(Number(project.currentWordCount) || 0, chapterWordSum);
  const currentChapterCount = normalizedChapters.length;

  const updatedComponents = (project.components || []).map(comp => {
    const derived = calculateComponentCompletion(comp, {
      ...project,
      chapters: normalizedChapters,
      currentWordCount: effectiveWordCount,
      currentChapterCount,
    });
    // Status update
    let status: ProjectComponent['status'] = 'Not Started';
    if (derived >= 100) status = 'Complete';
    else if (derived > 0) status = 'In Progress';

    return {
      ...comp,
      completionPercentage: derived,
      status,
    };
  });

  const overallCompleteness = calculateOverallCompleteness(updatedComponents);

  return {
    ...project,
    chapters: normalizedChapters,
    currentWordCount: effectiveWordCount,
    currentChapterCount,
    components: updatedComponents,
    overallCompleteness,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Generates smart "Next Step" recommendations for what the writer should work on next.
 */
export function getNextStepRecommendation(
  project: Project,
  lang: 'en' | 'id' = 'en'
): {
  title: string;
  description: string;
  actionText: string;
  tabTarget: 'overview' | 'plot' | 'writing' | 'characters' | 'worldbuilding' | 'notes' | 'settings';
} {
  const isId = lang === 'id';
  const chapters = project.chapters || [];

  // 1. Check for drafting in progress chapter
  const draftingChapter = chapters.find(c => c.status === 'Drafting');
  if (draftingChapter) {
    const chTitle = draftingChapter.title || (isId ? 'Tanpa Judul' : 'Untitled');
    const draftWords = (draftingChapter.wordCount || 0).toLocaleString();
    const targetWords = (draftingChapter.targetWordCount || 0).toLocaleString();
    const draftPct = draftingChapter.completionPercentage || 0;
    return isId
      ? {
          title: `Lanjutkan Bab ${draftingChapter.chapterNumber}: ${chTitle}`,
          description: `Saat ini telah mencapai ${draftPct}% (${draftWords} / ${targetWords} kata).`,
          actionText: 'Tulis Bab',
          tabTarget: 'writing',
        }
      : {
          title: `Continue Chapter ${draftingChapter.chapterNumber}: ${chTitle}`,
          description: `Currently ${draftPct}% complete (${draftWords} / ${targetWords} words).`,
          actionText: 'Write Chapter',
          tabTarget: 'writing',
        };
  }

  // 2. Check for draft complete chapters needing revision
  const needsRevision = chapters.find(c => c.status === 'Draft complete');
  if (needsRevision) {
    const revWords = (needsRevision.wordCount || 0).toLocaleString();
    return isId
      ? {
          title: `Revisi Bab ${needsRevision.chapterNumber}: ${needsRevision.title}`,
          description: `Draf pertama telah selesai dengan ${revWords} kata dan siap untuk tahap revisi.`,
          actionText: 'Mulai Revisi',
          tabTarget: 'writing',
        }
      : {
          title: `Revise Chapter ${needsRevision.chapterNumber}: ${needsRevision.title}`,
          description: `First draft is complete with ${revWords} words. Ready for your revision pass.`,
          actionText: 'Begin Revision',
          tabTarget: 'writing',
        };
  }

  // 3. Check for outlined chapters ready for drafting
  const outlinedChapter = chapters.find(c => c.status === 'Outlined');
  if (outlinedChapter) {
    return isId
      ? {
          title: `Mulai Menulis Bab ${outlinedChapter.chapterNumber}: ${outlinedChapter.title}`,
          description: 'Kerangka bab sudah siap. Anda dapat mulai menuliskan draf adegannya.',
          actionText: 'Mulai Menulis',
          tabTarget: 'writing',
        }
      : {
          title: `Start Drafting Chapter ${outlinedChapter.chapterNumber}: ${outlinedChapter.title}`,
          description: 'Outline is mapped out. Ready to begin drafting the scenes.',
          actionText: 'Start Drafting',
          tabTarget: 'writing',
        };
  }

  // 4. Check lowest completed component with significant weight
  const sortedComponents = [...(project.components || [])].sort(
    (a, b) => (a.completionPercentage || 0) - (b.completionPercentage || 0)
  );
  const lowest = sortedComponents[0];

  if (lowest && lowest.completionPercentage < 50) {
    if (lowest.key === 'characters') {
      return isId
        ? {
            title: 'Lengkapi Alur & Hubungan Karakter',
            description: `Kelengkapan daftar karakter Anda saat ini ${lowest.completionPercentage}%. Menambahkan motivasi dan hubungan antartokoh akan memperkuat inti cerita.`,
            actionText: 'Kelola Karakter',
            tabTarget: 'characters',
          }
        : {
            title: 'Flesh out Character Arcs & Relationships',
            description: `Your character roster is at ${lowest.completionPercentage}%. Adding motivations and relationship webs strengthens the story core.`,
            actionText: 'Manage Characters',
            tabTarget: 'characters',
          };
    }
    if (lowest.key === 'worldbuilding') {
      return isId
        ? {
            title: 'Perluas Latar & Detail Dunia Cerita',
            description: `Progres dunia cerita Anda baru mencapai ${lowest.completionPercentage}%. Catat faksi utama, aturan sihir, atau lokasi penting dalam cerita.`,
            actionText: 'Tambah Dunia Cerita',
            tabTarget: 'worldbuilding',
          }
        : {
            title: 'Expand Worldbuilding Lore & Locations',
            description: `Worldbuilding is at ${lowest.completionPercentage}%. Document key factions, magic rules, or pivotal settings.`,
            actionText: 'Add Worldbuilding',
            tabTarget: 'worldbuilding',
          };
    }
    if (lowest.key === 'outline' || lowest.key === 'plot') {
      return isId
        ? {
            title: 'Susun Rincian Plot & Tautan Bab',
            description: `Progres plot dan kerangka saat ini ${lowest.completionPercentage}%. Petakan poin-poin alur cerita lalu hubungkan langsung dengan bab terkait.`,
            actionText: 'Buka Ruang Plot',
            tabTarget: 'plot',
          }
        : {
            title: 'Build Your Plot Breakdown & Chapter Links',
            description: `Plot & outline progress is at ${lowest.completionPercentage}%. Map out your story beats and link them directly to chapters.`,
            actionText: 'Open Plot Workspace',
            tabTarget: 'plot',
          };
    }
  }

  // 5. Default next chapter or general polish
  const totalWordsStr = (project.currentWordCount || 0).toLocaleString();
  const overallPct = project.overallCompleteness || 0;
  return isId
    ? {
        title: `Lanjutkan ${project.title}`,
        description: `Total kelengkapan cerita saat ini ${overallPct}% dengan ${totalWordsStr} kata tertulis.`,
        actionText: 'Buka Proyek',
        tabTarget: 'overview',
      }
    : {
        title: `Continue ${project.title}`,
        description: `Overall story is ${overallPct}% complete across ${totalWordsStr} words.`,
        actionText: 'Open Project',
        tabTarget: 'overview',
      };
}

/**
 * Creates default component structure based on selected template.
 */
export function getDefaultComponentsForTemplate(template: Project['template']): ProjectComponent[] {
  switch (template) {
    case 'Short Story':
      return [
        { id: 'comp-1', name: 'Concept & Premise', key: 'concept', weight: 10, completionPercentage: 100, status: 'Complete' },
        { id: 'comp-2', name: 'Characters', key: 'characters', weight: 15, completionPercentage: 40, status: 'In Progress' },
        { id: 'comp-3', name: 'Beat Outline', key: 'outline', weight: 15, completionPercentage: 30, status: 'In Progress' },
        { id: 'comp-4', name: 'Draft', key: 'draft', weight: 35, completionPercentage: 0, status: 'Not Started' },
        { id: 'comp-5', name: 'Revision', key: 'revision', weight: 20, completionPercentage: 0, status: 'Not Started' },
        { id: 'comp-6', name: 'Final Polish', key: 'finalization', weight: 5, completionPercentage: 0, status: 'Not Started' },
      ];
    case 'Script':
      return [
        { id: 'comp-1', name: 'Logline & Treatment', key: 'synopsis', weight: 15, completionPercentage: 100, status: 'Complete' },
        { id: 'comp-2', name: 'Character Profiles', key: 'characters', weight: 15, completionPercentage: 50, status: 'In Progress' },
        { id: 'comp-3', name: 'Step Outline (Beat Sheet)', key: 'outline', weight: 20, completionPercentage: 40, status: 'In Progress' },
        { id: 'comp-4', name: 'First Draft Pages', key: 'draft', weight: 30, completionPercentage: 10, status: 'In Progress' },
        { id: 'comp-5', name: 'Rewrite & Table Read Pass', key: 'revision', weight: 15, completionPercentage: 0, status: 'Not Started' },
        { id: 'comp-6', name: 'Formatting & Polish', key: 'finalization', weight: 5, completionPercentage: 0, status: 'Not Started' },
      ];
    case 'Poetry':
      return [
        { id: 'comp-1', name: 'Theme & Collection Arc', key: 'concept', weight: 20, completionPercentage: 100, status: 'Complete' },
        { id: 'comp-2', name: 'Individual Poems Drafted', key: 'draft', weight: 50, completionPercentage: 20, status: 'In Progress' },
        { id: 'comp-3', name: 'Sequencing & Line Edits', key: 'revision', weight: 20, completionPercentage: 0, status: 'Not Started' },
        { id: 'comp-4', name: 'Final Proofing', key: 'finalization', weight: 10, completionPercentage: 0, status: 'Not Started' },
      ];
    case 'Novel':
    default:
      return [
        { id: 'comp-1', name: 'Concept & Hook', key: 'concept', weight: 5, completionPercentage: 100, status: 'Complete' },
        { id: 'comp-2', name: 'Synopsis', key: 'synopsis', weight: 5, completionPercentage: 80, status: 'In Progress' },
        { id: 'comp-3', name: 'Worldbuilding & Lore', key: 'worldbuilding', weight: 10, completionPercentage: 60, status: 'In Progress' },
        { id: 'comp-4', name: 'Character Sheets & Arcs', key: 'characters', weight: 15, completionPercentage: 70, status: 'In Progress' },
        { id: 'comp-5', name: 'Plot & Scene Outline', key: 'outline', weight: 15, completionPercentage: 65, status: 'In Progress' },
        { id: 'comp-6', name: 'Manuscript Draft', key: 'draft', weight: 30, completionPercentage: 45, status: 'In Progress' },
        { id: 'comp-7', name: 'Developmental & Line Revision', key: 'revision', weight: 15, completionPercentage: 20, status: 'In Progress' },
        { id: 'comp-8', name: 'Final Proof & Polish', key: 'finalization', weight: 5, completionPercentage: 0, status: 'Not Started' },
      ];
  }
}
