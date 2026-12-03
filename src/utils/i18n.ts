export type AppLanguage = 'en' | 'id';

export const translations = {
  en: {
    // Common Actions & Labels
    'common.close': 'Close',
    'common.cancel': 'Cancel',
    'common.confirm': 'Confirm',
    'common.save': 'Save',
    'common.saveChanges': 'Save Changes',
    'common.done': 'Done',
    'common.edit': 'Edit',
    'common.delete': 'Delete',
    'common.duplicate': 'Duplicate',
    'common.archive': 'Archive',
    'common.unarchive': 'Unarchive',
    'common.clear': 'Clear',
    'common.retry': 'Retry',
    'common.undo': 'Undo',
    'common.status': 'Status',
    'common.title': 'Title',
    'common.summary': 'Summary',
    'common.content': 'Content',
    'common.tags': 'Tags (comma separated)',
    'common.genre': 'Genre',
    'common.words': 'words',
    'common.wordsShort': 'w',
    'common.chapterShort': 'Ch',
    'common.in': 'in',
    'common.change': 'Change',
    'common.crop': 'Crop',
    'common.replace': 'Replace',
    'common.remove': 'Remove',

    // Brand & Navigation
    'brand.subtitle': 'fiction studio',
    'nav.dashboard': 'Dashboard',
    'nav.projects': 'Projects',
    'nav.characters': 'Characters',
    'nav.progress': 'Progress & Activity',
    'nav.settings': 'Settings',
    'nav.quickAutoInput': 'Quick Auto-Input',
    'nav.darkMode': 'Dark Mode',
    'nav.lightMode': 'Light Mode',
    'nav.signOut': 'Sign out',
    'nav.close': 'Close',
    'nav.backToProjects': 'Back to Projects',
    'nav.backToOverview': 'Back to Project Overview',
    'nav.backToDashboard': 'Dashboard',
    'nav.language': 'Language',
    'nav.expandSidebar': 'Expand sidebar',
    'nav.collapseSidebar': 'Collapse sidebar',
    'nav.wordsPerDay': 'w / day',

    // Header
    'header.searchWorkspace': 'Search workspace...',
    'header.autoInput': 'Auto Input',
    'header.newProject': 'New Project',
    'header.exportPrint': 'Export / Print Project',
    'header.switchToId': 'Switch language to Bahasa Indonesia',
    'header.switchToEn': 'Switch language to English',

    // Auth
    'auth.subtitle': 'Fiction Studio & Progress Tracker',
    'auth.desc': 'Sign in with Google to save your manuscripts in Cloudflare D1, protect your sessions with login risk controls, and export offline JSON backups.',
    'auth.cloudTitle': 'Cloudflare D1 Relational Storage',
    'auth.cloudDesc': 'Your projects, chapters, version history, and character sheets are stored securely per user in Cloudflare D1.',
    'auth.accessTitle': 'Login Security & Session Risk Guard',
    'auth.accessDesc': 'Verified sessions, new-device detection, activity audit logs, idle auto-lock, and remote session revocation.',
    'auth.privateTitle': 'Portable JSON Backup & Export',
    'auth.privateDesc': 'Export standalone JSON workspace archives, formatted PDFs, and EPUB e-books anytime.',
    'auth.continueGoogle': 'Sign in with Google',
    'auth.signingIn': 'Signing in...',
    'auth.signInError': 'Unable to sign in with Google. Please try again.',

    // Dashboard
    'dash.emptyTitle': 'Your next story starts here',
    'dash.emptyDesc': 'easywrite helps fiction authors organize manuscripts, map complex character relationships, and measure true story completeness without clutter.',
    'dash.createFirst': 'Create Your First Project',
    'dash.nextMilestone': 'Next Recommended Writing Milestone',
    'dash.quickLog': 'Quick Log',
    'dash.totalStories': 'Total Stories',
    'dash.completed': 'completed',
    'dash.activeStories': 'Active Stories',
    'dash.inActiveDrafting': 'In active drafting',
    'dash.avgCompleteness': 'Avg Completeness',
    'dash.acrossAllArcs': 'Across all stories',
    'dash.totalWords': 'Total Words',
    'dash.inManuscripts': 'In manuscripts',
    'dash.thisWeek': 'This Week',
    'dash.wordsPenned': 'Words written',
    'dash.writingStreak': 'Working Streak',
    'dash.day': 'Day',
    'dash.days': 'Days',
    'dash.steadyRhythm': 'Steady rhythm',
    'streak.paneTitle': 'Login & Working Streak Progress',
    'streak.paneSubtitle': 'Calculated automatically from your actual sign-in days and writing sessions.',
    'streak.workingTitle': 'Working Streak',
    'streak.loginTitle': 'Login Streak',
    'streak.bestLabel': 'Best:',
    'streak.totalWorkDays': 'working days',
    'streak.totalLoginDays': 'login days',
    'streak.workedToday': 'Worked today',
    'streak.writeToKeep': 'Work today to keep streak',
    'streak.startToday': 'Write or edit today to start',
    'streak.loggedInToday': 'Signed in today',
    'streak.notLoggedInToday': 'Not signed in today',
    'streak.last7Days': 'Last 7 Days',
    'streak.today': 'Today',
    'streak.legendWorked': 'Signed in & worked',
    'streak.legendLoginOnly': 'Signed in only',
    'streak.legendInactive': 'No activity',
    'streak.dailyGoalTitle': "Today's Writing Goal",
    'streak.goalReached': 'Daily goal reached!',
    'streak.loginShort': 'Login:',
    'streak.viewDetails': 'View Activity',
    'settings.widgetStreak': 'Login & Working Streak Pane',
    'dash.projectCompleteness': 'Project Completeness',
    'dash.derivedAuto': 'Derived automatically from story milestones',
    'dash.overallProgress': 'Overall Progress',
    'dash.chapters': 'chapters',
    'dash.recentProjects': 'Recent Projects',
    'dash.viewAllProjects': 'View All Projects',
    'dash.recentActivity': 'Recent Activity',
    'dash.allHistory': 'All History',
    'dash.words': 'words',
    'dash.noPremiseYet': 'No premise description provided yet.',

    // Projects List
    'proj.searchPlaceholder': 'Search projects by title, genre, or tag...',
    'proj.status': 'Status:',
    'proj.allStatuses': 'All Statuses',
    'proj.genre': 'Genre:',
    'proj.allGenres': 'All Genres',
    'proj.viewingArchived': 'Viewing Archived',
    'proj.showArchived': 'Show Archived',
    'proj.sort': 'Sort:',
    'proj.sortUpdated': 'Recently Updated',
    'proj.sortCreated': 'Recently Created',
    'proj.sortAlpha': 'Alphabetical',
    'proj.sortHigh': 'Highest Progress',
    'proj.sortLow': 'Lowest Progress',
    'proj.archivedBanner': 'Viewing archived story projects',
    'proj.backToActive': 'Back to Active Projects',
    'proj.noMatchTitle': 'No projects matched your filters',
    'proj.noMatchDesc': 'Try adjusting your search query, status filters, or create a brand new story.',
    'proj.resetFilters': 'Reset Filters',
    'proj.overallCompleteness': 'Overall Completeness',
    'proj.progress': 'Progress',
    'proj.open': 'Open',
    'proj.updated': 'Updated',
    'proj.noDescription': 'No description provided.',
    'proj.gridView': 'Grid view',
    'proj.listView': 'List view',
    'proj.favorite': 'Favorite',
    'proj.markFavorite': 'Mark as favorite',
    'proj.removeFavorite': 'Remove from favorites',
    'proj.duplicateProject': 'Duplicate project',
    'proj.deleteProject': 'Delete project',
    'proj.deleteTitle': 'Delete Story Project?',
    'proj.deleteConfirm': 'Delete Project',
    'proj.noSelected': 'No project selected.',
    'proj.updateCoverTitle': 'Update Project Cover',
    'proj.updateCoverHint': 'Click to update project cover image',
    'proj.coverUpdated': 'Cover image updated',
    'proj.coverRemoved': 'Cover image removed',
    'proj.bookCoverRatio': '512×800 px Book Cover',
    'proj.chsShort': 'chs',
    'proj.charsShort': 'chars',

    // Project Detail Tabs
    'tab.overview': 'Overview',
    'tab.plot': 'Plot & Breakdown',
    'tab.chapters': 'Chapters',
    'tab.characters': 'Characters',
    'tab.worldbuilding': 'Worldbuilding',
    'tab.notes': 'Notes',
    'tab.settings': 'Settings',
    'status.saving': 'Saving...',
    'status.saved': 'Saved',
    'status.retrySave': 'Retry save',
    'status.unableToSave': 'Unable to save',
    'status.unsavedChanges': 'Unsaved changes...',
    'example.badge': 'Example',
    'example.storyBadge': 'Example Story',

    // Plot & Breakdown Tab
    'plot.title': 'Story Plot & Breakdown',
    'plot.subtitle': 'Write down your full overarching plot, then break it down into structured story beats linked directly to your chapters.',
    'plot.masterPlotTitle': 'Master Story Plot',
    'plot.masterPlotDesc': 'Write the complete storyline from opening hook to climax and resolution. Saved automatically to Cloudflare D1.',
    'plot.masterPlotPlaceholder': 'Write your full story plot here—major acts, twists, character turning points, central conflict, and ending...',
    'plot.breakdownTitle': 'Plot Breakdown & Chapter Links',
    'plot.breakdownSubtitle': 'Break your plot into actionable beats and connect each beat directly to a chapter.',
    'plot.addBeat': 'Add Plot Beat',
    'plot.newBeatTitle': 'New Plot Beat',
    'plot.beatTitle': 'Beat Title',
    'plot.beatTitlePlaceholder': 'e.g. Inciting Incident: The Archive Fire',
    'plot.actLabel': 'Story Act / Arc',
    'plot.statusLabel': 'Beat Status',
    'plot.linkChapterLabel': 'Link to Chapter',
    'plot.unlinkedOption': 'Not linked to a chapter yet',
    'plot.summaryLabel': 'Plot Beat Summary',
    'plot.summaryPlaceholder': 'What happens in this plot beat? What drives the story forward?',
    'plot.conflictLabel': 'Conflict / Stakes (Optional)',
    'plot.conflictPlaceholder': 'What obstacle or tension rises here?',
    'plot.outcomeLabel': 'Outcome / Turn (Optional)',
    'plot.outcomePlaceholder': 'How does this beat change the situation?',
    'plot.saveBeat': 'Save Plot Beat',
    'plot.allActs': 'All Acts',
    'plot.filterAll': 'All Beats',
    'plot.filterLinked': 'Linked to Chapter',
    'plot.filterUnlinked': 'Unlinked Only',
    'plot.totalBeats': 'Plot Beats',
    'plot.linkedBeats': 'Linked to Chapters',
    'plot.unlinkedBeats': 'Unlinked',
    'plot.openChapter': 'Open Chapter',
    'plot.createChapter': 'Create Chapter from Beat',
    'plot.linkedTo': 'Linked to',
    'plot.notLinked': 'Unlinked beat',
    'plot.noBeatsTitle': 'No plot breakdown beats yet',
    'plot.noBeatsDesc': 'Break your master plot down into key acts and turning points, then link each beat directly to a chapter.',
    'plot.addFirstBeat': 'Add First Plot Beat',
    'plot.noMatchFilter': 'No plot beats match the current filter.',
    'plot.moveUp': 'Move beat up',
    'plot.moveDown': 'Move beat down',
    'plot.editBeatTitle': 'Edit plot beat',
    'plot.deleteBeatTitle': 'Delete Plot Beat?',
    'plot.deleteBeatConfirm': 'Delete Plot Beat',
    'plot.linkedPlotBeats': 'Linked Plot Beats',
    'plot.manageInPlot': 'Manage in Plot',
    'plot.noLinkedPlotBeats': 'No plot beats linked to this chapter yet.',
    'plot.exportPlotTitle': '1B. Master Story Plot & Breakdown',
    'plot.viewFlow': 'Flow Diagram',
    'plot.viewList': 'List View',
    'plot.flowHint': 'Drag from a plot connector to a chapter to link · Drag nodes to arrange',
    'plot.flowConnectingPlot': 'Drop onto a chapter to connect, or click a chapter card',
    'plot.flowConnectingChapter': 'Drop onto a plot beat to connect, or click a plot beat card',
    'plot.flowCancelConnect': 'Cancel',
    'plot.flowZoomIn': 'Zoom in',
    'plot.flowZoomOut': 'Zoom out',
    'plot.flowFitView': 'Fit View',
    'plot.flowAutoArrange': 'Auto-Arrange',
    'plot.flowExpandCanvas': 'Expand Canvas',
    'plot.flowCompactCanvas': 'Standard Height',
    'plot.flowColumnPlots': 'Plot Breakdown',
    'plot.flowColumnChapters': 'Manuscript Chapters',
    'plot.flowLinkedSummary': 'linked',
    'plot.flowUnlinkEdge': 'Disconnect link',
    'plot.flowConnectHandle': 'Drag to connect to a chapter',
    'plot.flowChapterHandle': 'Drop a plot beat here or drag to a plot beat',
    'plot.flowNoChapters': 'No chapters yet. Create a chapter from any plot beat or add one in Chapters.',
    'plot.flowBeatsLinked': 'plot beats',
    'plot.flowBeatLinked': 'plot beat',
    'plot.flowNoBeatsLinked': 'No linked beats',
    'plot.flowQuickAddChapter': 'Go to Chapters',
    'plot.flowEditBeat': 'Edit beat',
    'export.secPlot': 'Plot',

    // Writing / Chapters Tab
    'writing.title': 'Chapter & Draft Workspace',
    'writing.subtitle': 'Write chapter drafts directly in the ultra-wide editor below. Word counts and goal percentages update automatically as you write.',
    'writing.addChapter': 'Add Chapter',
    'writing.combinedProgress': 'Combined Chapter Word Goal Progress',
    'writing.newChapter': 'New Story Chapter',
    'writing.chapterTitle': 'Chapter Title',
    'writing.chapterTitlePlaceholder': 'e.g. The Embers of Trowulan',
    'writing.targetWordCount': 'Target Word Count',
    'writing.chapterSummary': 'Chapter Summary / Beat',
    'writing.chapterSummaryPlaceholder': 'What happens in this chapter? Who is present? What changes?',
    'writing.saveChapter': 'Save Chapter',
    'writing.cancel': 'Cancel',
    'writing.writeDraft': 'Write Draft',
    'writing.hideDraft': 'Hide Draft',
    'writing.chapterDraft': 'Chapter',
    'writing.draftLabel': 'Draft',
    'writing.achieved': 'achieved',
    'writing.expandHeight': 'Expand Height',
    'writing.standardHeight': 'Standard Height',
    'writing.save': 'Save',
    'writing.autoSaving': 'Auto-saving...',
    'writing.authorNotes': 'Author Notes:',
    'writing.scenes': 'Scenes',
    'writing.scene': 'Scene',
    'writing.addScene': 'Add Scene',
    'writing.newSceneBeat': 'New Scene Beat',
    'writing.sceneTitlePlaceholder': 'Scene title',
    'writing.sceneWordsPlaceholder': 'Target / words',
    'writing.sceneSummaryPlaceholder': 'Scene summary / key action...',
    'writing.noScenes': 'No sub-scenes defined yet. Write directly in the chapter draft above or break down beats into scenes.',
    'writing.closeWorkspace': 'Close Chapter Workspace',
    'writing.noChaptersTitle': 'No chapters in this story yet',
    'writing.noChaptersDesc': 'Begin by creating Chapter 1 to open the ultra-wide draft editor and track manuscript words automatically.',
    'writing.addFirstChapter': 'Add First Chapter',
    'writing.saveChanges': 'Save Changes',
    'writing.currentWordCount': 'Current Word Count',
    'writing.autoCountedHint': '(Auto-counted from draft)',
    'writing.syncedLiveDraft': 'words (synced live with chapter draft)',
    'writing.editingChapter': 'Editing Chapter',
    'writing.editMetaTitle': 'Edit chapter metadata',
    'writing.deleteChapterTitle': 'Delete Chapter?',
    'writing.deleteChapterConfirm': 'Delete Chapter',
    'writing.chars': 'chars',
    'writing.para': 'para',
    'writing.paras': 'paras',
    'writing.revisionMemoPlaceholder': 'Short private checklist for your next revision pass (write your chapter draft in the main Writing Editor)',
    'writing.draftPlaceholderSuffix': 'Word count and goal progress update automatically as you type, and your draft saves securely to Cloudflare D1.',
    'editor.undo': 'Undo',
    'editor.redo': 'Redo',
    'editor.bold': 'Bold (Ctrl+B)',
    'editor.italic': 'Italic (Ctrl+I)',
    'editor.underline': 'Underline (Ctrl+U)',
    'editor.strike': 'Strikethrough',
    'editor.clearFormat': 'Clear formatting',
    'editor.alignLeft': 'Align Left',
    'editor.alignCenter': 'Align Center',
    'editor.alignRight': 'Align Right',
    'editor.alignJustify': 'Justify',
    'editor.lineSpacing': 'Line spacing',
    'editor.paraSpacing': 'Paragraph spacing',
    'editor.paraCompact': 'Compact',
    'editor.paraNormal': 'Normal',
    'editor.paraRelaxed': 'Relaxed',
    'editor.autoIndent': 'Enter indent',
    'editor.indentOff': '0px (Off)',
    'editor.indentAuto': '6px (Auto)',
    'editor.bulletList': 'Bulleted list',
    'editor.numberedList': 'Numbered list',
    'editor.quote': 'Blockquote',
    'editor.increaseIndent': 'Increase indent',
    'editor.decreaseIndent': 'Decrease indent',
    'editor.fontSerif': 'Serif',
    'editor.fontSans': 'Sans',
    'editor.fontMono': 'Mono',
    'editor.revisionMemo': 'Private Revision Memo (Metadata only — not shown as draft)',
    'writing.saveChapterAction': 'Save Chapter',
    'writing.finishChapter': 'Finish Chapter',
    'writing.unsavedDraftBadge': 'Unsaved local draft',
    'writing.draftWordLabel': 'Current draft',
    'writing.savedChapterWordsLabel': 'Saved chapter',
    'writing.totalSavedWordsLabel': 'Total saved manuscript',
    'writing.unsavedDiffHint': 'Unsaved draft changes stay in browser storage until you click Save Chapter or Finish Chapter.',
    'writing.recoverTitle': 'Unsaved session draft recovered',
    'writing.recoverDesc': 'Your unfinished writing from an earlier session was restored locally and is not counted in your saved manuscript yet.',
    'writing.recoverKeep': 'Keep Editing Draft',
    'writing.recoverDiscard': 'Discard Unsaved Draft',
    'writing.discardDraft': 'Discard Draft',
    'writing.chapterSavedToast': 'Chapter saved to Cloudflare D1',
    'writing.chapterFinishedToast': 'Chapter finished and saved to Cloudflare D1',
    'writing.lastSavedAt': 'Last saved:',
    'editor.autoCap': 'Auto-Cap',
    'editor.autoCapDesc': 'Capitalize sentence starts & direct quotes (EYD V / English) without Title Case',
    'editor.proofreading': 'Proofread',
    'editor.proofLangAuto': 'Auto',
    'editor.proofLangEn': 'EN',
    'editor.proofLangId': 'ID',
    'editor.checkWriting': 'Check Writing',
    'proof.title': 'Writing & Proofreading Suggestions',
    'proof.empty': 'No spelling, capitalization, or spacing issues spotted in this chapter.',
    'proof.accept': 'Accept',
    'proof.ignore': 'Ignore',
    'proof.addDict': 'Add to dictionary',
    'proof.reviewOnly': 'Review note',

    // Chapter Version History
    'history.button': 'History',
    'history.title': 'Chapter Version History',
    'history.subtitle': 'Review and restore snapshots saved automatically across your writing sessions or created manually.',
    'history.saveSnapshot': 'Save Snapshot',
    'history.savingSnapshot': 'Saving...',
    'history.labelPlaceholder': 'Optional snapshot label (e.g. Before ending rewrite)',
    'history.savedSnapshots': 'Saved Snapshots',
    'history.currentLive': 'Current Live Draft',
    'history.noSnapshotsTitle': 'No snapshots saved for this chapter yet',
    'history.noSnapshotsDesc': 'Snapshots are captured automatically as you write across sessions, or you can save a manual checkpoint anytime.',
    'history.sourceAuto': 'Session Auto-Save',
    'history.sourceManual': 'Manual Checkpoint',
    'history.sourceRestoreBackup': 'Pre-Restore Backup',
    'history.previewTab': 'Formatted Preview',
    'history.compareTab': 'Compare with Current',
    'history.restoreBtn': 'Restore This Version',
    'history.restoring': 'Restoring...',
    'history.restoreConfirmTitle': 'Restore Chapter Snapshot?',
    'history.restoreConfirmMsg': 'Your current draft will be backed up automatically as a Pre-Restore snapshot before replacing the editor content.',
    'history.restoreConfirmCta': 'Yes, Restore Version',
    'history.deleteSnapshot': 'Delete snapshot',
    'history.snapshotSavedToast': 'Chapter snapshot saved to Version History',
    'history.snapshotRestoredToast': 'Chapter restored from snapshot (current draft backed up)',
    'history.snapshotDeletedToast': 'Snapshot removed from Version History',
    'history.emptyDraftSnapshot': 'Empty draft in this snapshot.',
    'history.diffAdded': 'In snapshot (will be restored)',
    'history.diffRemoved': 'In current draft (will be replaced)',
    'history.diffIdentical': 'This snapshot matches your current live draft.',
    'history.sameWords': 'Same length',
    'history.loading': 'Loading version history...',

    // Overview Tab
    'overview.overallTitle': 'Overall Story Completeness',
    'overview.calculatedFrom': 'Calculated from',
    'overview.storyComponents': 'story components',
    'overview.manuscriptWords': 'Manuscript Words:',
    'overview.chaptersTracked': 'Chapters Tracked:',
    'overview.charactersMapped': 'Characters Mapped:',
    'overview.recommendedNext': 'Recommended Next Step',
    'overview.logQuickUpdate': 'Log Quick Update',
    'overview.premiseArt': 'Manuscript Premise & Cover Art',
    'overview.replaceCover': 'Replace Cover Image',
    'overview.uploadCover': 'Upload Cover Image',
    'overview.changeCover': 'Change Cover',
    'overview.targetLabel': 'Target:',
    'overview.premisePlaceholder': 'Write your story premise, synopsis, or logline here (saved automatically)...',
    'overview.keyCharacters': 'Key Characters & Cast Overview',
    'overview.keyCharactersDesc': 'Cast illustrations, roles, and motivations.',
    'overview.manageCast': 'Manage Cast Roster',
    'overview.noCharactersYet': 'No characters added yet. Go to the Characters tab to create your cast.',
    'overview.noNotes': 'No notes',
    'overview.componentBreakdown': 'Story Component Breakdown',
    'overview.componentBreakdownDesc': 'Weighted system measuring each stage of your fiction workflow.',
    'overview.weightLabel': 'weight',
    'overview.adjustWeights': 'Adjust Weights & Settings',
    'overview.openTracker': 'Open Chapter Tracker',
    'overview.storyActivity': 'Story Activity Log',
    'overview.updatesRecorded': 'updates recorded',
    'overview.noActivityYet': 'No activity entries recorded yet for this project.',
    'overview.coverModalTitle': 'Update Story Cover Art',

    // Characters Tab & Global Characters View
    'char.title': 'Character Sheets & Cast Arcs',
    'char.subtitle': 'Manage motivations, flaws, secrets, and interconnected relationship dynamics.',
    'char.globalTitle': 'Story Characters & Cast Roster',
    'char.globalSubtitle': 'Overview of all protagonists, antagonists, and supporting cast across your fiction workspace.',
    'char.totalCharacters': 'Total Characters',
    'char.addCharacter': 'Add Character',
    'char.createCharacter': 'Create Character',
    'char.cardsView': 'Cards View',
    'char.mapView': 'Relationship Network Map',
    'char.searchPlaceholder': 'Search characters by name, traits, or role...',
    'char.role': 'Role:',
    'char.allRoles': 'All Roles',
    'char.story': 'Story:',
    'char.allStories': 'All Stories',
    'char.mapTitle': 'Relationship Web & Dynamic Ties',
    'char.mapSubtitle': 'Visualizing how characters interact, ally, clash, and exert influence over each other.',
    'char.nodesMapped': 'Nodes Mapped',
    'char.backToCards': 'Back to Cards',
    'char.noOutgoingRels': 'No outgoing relationships logged.',
    'char.castDefault': 'Cast',
    'char.castMember': 'Cast Member',
    'char.look': 'Look:',
    'char.goal': 'Goal:',
    'char.conflict': 'Conflict:',
    'char.keyTies': 'Key Ties',
    'char.tiesLogged': 'ties logged',
    'char.editSheet': 'Edit Sheet',
    'char.editProfile': 'Edit Profile',
    'char.viewSheet': 'View Sheet',
    'char.noCharactersTitle': 'No characters found',
    'char.noCharactersDesc': 'Add your protagonist, antagonist, and supporting cast to begin tracking arcs.',
    'char.noGlobalDesc': 'Select a project from the workspace or adjust your search filter.',
    'char.noVisualDesc': 'No visual description yet.',
    'char.editModalTitle': 'Edit Character',
    'char.createModalTitle': 'Create Character Profile',
    'char.sec1': '1. Basic Identity & Illustration',
    'char.portraitLabel': 'Character Illustration / Portrait',
    'char.portraitHint': 'Upload character artwork (JPG, PNG, WEBP · Max 10 MB). Preview, crop, and reposition.',
    'char.portraitRatio': '1:1 Square Portrait',
    'char.fullName': 'Full Name *',
    'char.roleInStory': 'Role in Story',
    'char.nickname': 'Nickname / Title',
    'char.ageGender': 'Age / Gender',
    'char.occupation': 'Occupation / Rank',
    'char.sec2': '2. Appearance & Psychology',
    'char.appearance': 'Physical Appearance',
    'char.appearancePlaceholder': 'Height, build, scars, clothing style, distinctive gestures...',
    'char.personality': 'Personality & Flaws',
    'char.personalityPlaceholder': 'Stoic, cynical, fiercely loyal, prone to isolation...',
    'char.sec3': '3. Narrative Arc & Secrets',
    'char.goalsMotivation': 'Core Goal & Motivation',
    'char.goalsPlaceholder': 'What do they desperately want? Why must they have it?',
    'char.conflictLabel': 'Internal / External Conflict',
    'char.conflictPlaceholder': 'What obstacle stands in their way? What is their inner battle?',
    'char.arcLabel': 'Character Arc',
    'char.arcPlaceholder': 'From cold assassin to protector of the dynasty',
    'char.secretsLabel': 'Hidden Secrets',
    'char.secretsPlaceholder': 'Knows the legitimate heir is still alive',
    'char.sec4': '4. Character Relationships',
    'char.linkCharacter': 'Link to Character...',
    'char.relTypePlaceholder': 'Type (e.g. Rival, Ally, Sibling)',
    'char.relDescPlaceholder': 'Relationship dynamic / details',
    'char.addTie': 'Add Tie',
    'char.basicProfile': 'Basic Profile',
    'char.keyRelationships': 'Key Relationships:',
    'char.changeImage': 'Change image',
    'char.uploadImage': 'Upload image',
    'char.narrativeArcConflicts': 'Narrative Arc & Conflicts',
    'char.goalsHeading': 'Goals & Motivation',
    'char.noGoalEntered': 'No goal entered yet.',
    'char.conflictHeading': 'Conflict & Obstacles',
    'char.noConflictEntered': 'No conflict entered yet.',
    'char.tiesHeading': 'Ties & Dynamic Relationships',
    'char.noRelsForChar': 'No relationships logged for this character.',
    'char.removeTitle': 'Remove Character?',
    'char.removeConfirm': 'Remove Character',
    'char.duplicateTooltip': 'Duplicate character',
    'char.deleteTooltip': 'Delete character',
    'char.graphTabLabel': 'Relationship Graph',
    'char.cardsTabLabel': 'Cards View',
    'char.graphHint': 'Drag from a character connector to another character to link · Drag nodes to arrange',
    'char.graphConnecting': 'Drop onto another character or click a character card to define the relationship',
    'char.graphTiesCount': 'links',
    'char.graphConnectBtn': 'Link',
    'char.graphConnectHandle': 'Drag to link with another character',
    'char.graphCreateTitle': 'Define Character Relationship',
    'char.graphEditTitle': 'Edit Relationship Link',
    'char.graphTypeLabel': 'Relationship Type',
    'char.graphCustomTypePlaceholder': 'Or enter a custom type (e.g. Bodyguard, Ex-Spouse)',
    'char.graphDescLabel': 'Dynamic / Notes (Optional)',
    'char.graphDescPlaceholder': 'Describe their bond, history, tension, or secret...',
    'char.graphMutualLabel': 'Also create reverse link',
    'char.graphSaveLink': 'Create Link',
    'char.graphUpdateLink': 'Update Link',
    'char.graphRemoveLink': 'Remove Link',
    'char.graphAllTypes': 'All Ties',
    'char.graphOtherTypes': 'Custom',
    'char.graphOutgoing': 'out',
    'char.graphIncoming': 'in',
    'char.graphNeedTwoHint': 'Add at least one more character to drag and connect relationships between cast members.',
    'char.graphLinkCreatedToast': 'Character relationship linked',
    'char.graphLinkUpdatedToast': 'Relationship updated',
    'char.graphLinkRemovedToast': 'Relationship link removed',
    'relType.Ally': 'Ally',
    'relType.Rival': 'Rival',
    'relType.Enemy': 'Enemy',
    'relType.Family': 'Family',
    'relType.Romantic': 'Romantic',
    'relType.Mentor': 'Mentor',
    'relType.Betrayal': 'Betrayal',
    'relType.Secret': 'Secret',

    // Worldbuilding Tab
    'world.title': 'Worldbuilding Codex & Setting',
    'world.subtitle': 'Document magic systems, geographical kingdoms, historical timelines, and faction politics.',
    'world.addEntry': 'Add Lore Entry',
    'world.addFirstEntry': 'Add First Lore Entry',
    'world.searchPlaceholder': 'Search lore by title, contents, or tags...',
    'world.category': 'Category:',
    'world.categoryLabel': 'Category',
    'world.allCategories': 'All Categories',
    'world.editEntryTitle': 'Edit Worldbuilding Entry',
    'world.newEntryTitle': 'New Worldbuilding Entry',
    'world.titlePlaceholder': 'e.g. Trowulan Red-Brick Citadel',
    'world.contentLabel': 'Content / Lore Details',
    'world.contentPlaceholder': 'Describe the significance, geography, rules, or historical origins...',
    'world.tagsPlaceholder': 'Capital, Canals, Ancient',
    'world.saveEntry': 'Save Entry',
    'world.noEntriesTitle': 'No worldbuilding entries found',
    'world.noEntriesDesc': "Add your world's laws, ancient cities, factions, or magic principles.",
    'world.deleteTitle': 'Delete Lore Entry?',
    'world.deleteConfirm': 'Delete Entry',
    'world.editTooltip': 'Edit entry',
    'world.deleteTooltip': 'Delete entry',

    // Notes Tab
    'notes.title': 'Story Notes & Brainstorms',
    'notes.subtitle': 'Jot down pacing notes, dialogue snippets, draft revisions, and research references.',
    'notes.newNote': 'New Note',
    'notes.editNote': 'Edit Note',
    'notes.addFirstNote': 'Add First Note',
    'notes.searchPlaceholder': 'Search notes...',
    'notes.pin': 'Pin note to top',
    'notes.unpin': 'Unpin note',
    'notes.editTooltip': 'Edit note',
    'notes.deleteTooltip': 'Delete note',
    'notes.noNotesTitle': 'No notes in this story yet',
    'notes.noNotesDesc': 'Write down scene brainstorms, character dialogue snippets, or revision goals.',
    'notes.titlePlaceholder': 'e.g. Dialogue checks for Chapter 9',
    'notes.contentPlaceholder': 'Write note contents...',
    'notes.tagsPlaceholder': 'Drafting, Pacing, Check',
    'notes.pinCheckbox': 'Pin to top of story notes',
    'notes.saveNote': 'Save Note',
    'notes.untitled': 'Untitled Note',
    'notes.deleteTitle': 'Delete Note?',
    'notes.deleteConfirm': 'Delete Note',

    // Project Settings Tab
    'projSettings.autoSaveNotice': 'Changes save automatically to your Cloudflare D1 workspace.',
    'projSettings.savedToast': 'Project settings saved',
    'projSettings.secA': 'A. General Story Details',
    'projSettings.titleLabel': 'Title *',
    'projSettings.subtitleLabel': 'Subtitle / Tagline',
    'projSettings.premiseLabel': 'Premise / Description',
    'projSettings.coverLabel': 'Project Cover Image',
    'projSettings.coverHint': 'Upload custom book cover artwork (512×800 px · JPG, PNG, WEBP · Max 10 MB). Preview, crop, zoom, and reposition.',
    'projSettings.secB': 'B. Writing Targets & Pace',
    'projSettings.targetWords': 'Target Words',
    'projSettings.targetChapters': 'Target Chapters',
    'projSettings.dailyGoal': 'Daily Goal (Words)',
    'projSettings.completionDate': 'Completion Date',
    'projSettings.secC': 'C. Narrative Lifecycle Stage',
    'projSettings.secD': 'D. Completeness Calculation Weights',
    'projSettings.totalWeight': 'Total Weight:',
    'projSettings.balanced': '(Balanced)',
    'projSettings.recommended100': '(Recommended: 100%)',
    'projSettings.weightsDesc': 'Configure the weight percentage assigned to each stage of your story. Overall project completeness is derived automatically from these weights.',
    'projSettings.currentCompletion': 'Current Completion:',
    'projSettings.weight': 'Weight:',
    'projSettings.manualOverride': 'Manual Override:',
    'projSettings.saveAll': 'Save All Settings',
    'projSettings.secE': 'E. Project Danger Zone',
    'projSettings.dupTitle': 'Duplicate Project',
    'projSettings.dupDesc': 'Create an exact clone of this story with all characters, chapters, and outline notes.',
    'projSettings.archiveTitle': 'Archive Project',
    'projSettings.unarchiveTitle': 'Unarchive Project',
    'projSettings.archiveDesc': 'Hide this project from default active dashboard views without deleting its manuscript data.',
    'projSettings.deleteTitle': 'Delete Project',
    'projSettings.deleteDesc': 'Permanently delete this project, characters, chapters, and all activity history. This cannot be undone.',
    'projSettings.deleteModalTitle': 'Permanently Delete Story Project?',
    'projSettings.deleteModalConfirm': 'Yes, Delete Project',

    // New Project Modal
    'newProj.title': 'Create New Story Project',
    'newProj.subtitle': 'Choose a structure template to initialize your story tracking components.',
    'newProj.templateLabel': 'Story Template',
    'newProj.tmplNovelDesc': 'Full-length book manuscript with chapters, arcs, & deep lore',
    'newProj.tmplShortDesc': 'Focused narrative, single beat arc, tight word budget',
    'newProj.tmplFanficDesc': 'Episodic story arcs, character tags, canon divergence',
    'newProj.tmplScriptDesc': 'Scene-by-scene beat sheet, three-act structure',
    'newProj.tmplPoetryDesc': 'Thematic poems, stanzas, motifs, and sequencing',
    'newProj.tmplCustomDesc': 'Freely configured components, goals, and targets',
    'newProj.projectTitle': 'Project Title',
    'newProj.titlePlaceholder': 'e.g. Seven Vengeances, The Bone Orchard, Glass City',
    'newProj.subtitleOptional': 'Subtitle or Tagline (Optional)',
    'newProj.subtitlePlaceholder': 'e.g. An oath sworn in ash and blood',
    'newProj.premiseLabel': 'Premise / Logline',
    'newProj.premisePlaceholder': 'What is the central hook, protagonist conflict, and overarching dramatic stakes?',
    'newProj.genrePlaceholder': 'e.g. Historical Fantasy, Thriller, Sci-Fi',
    'newProj.initialStatus': 'Initial Status',
    'newProj.coverOptional': 'Project Cover Image (Optional)',
    'newProj.coverHint': 'Upload custom book artwork (512×800 px · JPG, PNG, or WEBP up to 10 MB) with interactive cropping.',
    'newProj.targetDate': 'Target Completion Date',
    'newProj.tagsPlaceholder': 'Dark Fantasy, Revenge, Dual POV',
    'newProj.submitError': 'Unable to save project. Your changes have not been lost.',
    'newProj.createCta': 'Create Project',

    // Auto Input Modal
    'autoInput.title': 'Automatic Writing Input',
    'autoInput.subtitle': 'Log chapters, words, characters, or revisions in plain language without manual form-filling.',
    'autoInput.tryExample': 'Try an example prompt:',
    'autoInput.questionLabel': 'What did you write or update today?',
    'autoInput.placeholder': 'e.g. I finished Chapter 8 of Seven Vengeances and wrote approximately 1,250 words.',
    'autoInput.successTitle': 'Progress successfully updated!',
    'autoInput.successDesc': 'Changes applied and recorded to activity timeline.',
    'autoInput.detectedTitle': 'Detected Story & Activity',
    'autoInput.confidence': 'Confidence:',
    'autoInput.lowConfidenceTitle': 'Low confidence match',
    'autoInput.targetProject': 'Target Project',
    'autoInput.actionType': 'Action Type',
    'autoInput.changesToApply': 'Changes to be applied:',
    'autoInput.noChangesDetected': 'No structured changes detected yet.',
    'autoInput.applyChanges': 'Apply Changes',

    // Global Search Modal
    'search.placeholder': 'Search projects, characters, chapters, notes, activities...',
    'search.emptyPrompt': 'Type to search your entire writing workspace...',
    'search.trySearching': 'Try searching:',
    'search.noResults': 'No results found for',
    'search.pressEscPrefix': 'Press',
    'search.pressEscSuffix': 'to exit search',

    // Activity & Progress View
    'activity.bestStreak': 'Best streak:',
    'activity.totalWordsPenned': 'Total Words Written',
    'activity.sessionsPrefix': 'Across',
    'activity.sessionsSuffix': 'sessions',
    'activity.dailyAvg': 'Daily Average',
    'activity.wPerDay': 'w/day',
    'activity.healthyRhythm': 'Across active writing days',
    'activity.noWritingYet': 'Start writing to track average',
    'activity.activeManuscripts': 'Active Manuscripts',
    'activity.inProgressRevising': 'In progress & revising',
    'activity.velocityTitle': 'Writing Velocity (Last 7 Days)',
    'activity.velocityDesc': 'Daily output in words added to your story chapters.',
    'activity.wordsTotal': 'words total',
    'activity.filterAll': 'All Activities',
    'activity.filterChapter': 'Chapters',
    'activity.filterCharacter': 'Characters',
    'activity.filterWords': 'Word Counts',
    'activity.overall': 'overall',
    'activity.revertTooltip': 'Revert this change',
    'activity.noActivityMatch': 'No activity matching the selected filters.',

    // Image Upload
    'upload.tooLarge': 'Image is too large. Please choose an image under 10 MB.',
    'upload.unsupported': 'Unsupported image format. Please upload JPG, PNG, or WEBP.',
    'upload.failed': 'Upload failed.',
    'upload.removed': 'Image removed',
    'upload.customImage': 'Custom Image',
    'upload.readyDesc': 'Persistent storage ready. Displayed on cards and exports.',
    'upload.altLabel': 'Image Alt Description (Accessibility)',
    'upload.altPlaceholder': 'Describe the illustration...',
    'upload.cta': 'Upload image',
    'upload.coverHint': '512×800 px recommended · JPG, PNG or WEBP · Max 10 MB',
    'upload.generalHint': 'JPG, PNG or WEBP · Max 10 MB',
    'upload.dragDrop': 'Drag and drop or click to browse',

    // Global Settings
    'settings.title': 'Application & Writer Preferences',
    'settings.subtitle': 'Configure pen name, language, security & session risk controls, and local JSON backups.',
    'settings.accountTitle': 'Google Account & Cloudflare D1 Storage',
    'settings.signOut': 'Sign Out',
    'security.title': 'Security & Login Risk Management',
    'security.subtitle': 'Monitor sign-in risk signals, enforce idle auto-lock, manage active sessions, and review your account security log.',
    'security.riskLow': 'Low Risk',
    'security.riskMedium': 'Elevated Risk',
    'security.riskHigh': 'High Risk',
    'security.verifiedEmail': 'Verified Google Email',
    'security.unverifiedEmail': 'Unverified Email',
    'security.idleTimeoutLabel': 'Inactivity Auto-Lock',
    'security.idleOff': 'Disabled',
    'security.idle15': '15 minutes',
    'security.idle30': '30 minutes (Recommended)',
    'security.idle60': '60 minutes',
    'security.activeSessions': 'Active Sessions',
    'security.currentSession': 'Current device',
    'security.revoke': 'Revoke',
    'security.revokeOthers': 'Sign Out Other Devices',
    'security.revokeOthersTitle': 'Sign Out All Other Devices?',
    'security.revokeOthersMessage': 'This will immediately revoke all other active easywrite sessions on other browsers or devices. Your current session will remain signed in.',
    'security.auditLogTitle': 'Recent Security Activity',
    'security.noAuditLogs': 'No security events recorded yet.',
    'security.alertTitle': 'Unusual Sign-In Signal Detected',
    'security.reviewSessions': 'Review Security',
    'security.dismiss': 'Dismiss',
    'settings.profileTitle': 'Author Profile & Goals',
    'settings.authorName': 'Author Name',
    'settings.penName': 'Pen Name / Public Byline',
    'settings.dailyGoal': 'Global Daily Writing Goal (Words)',
    'settings.saveProfile': 'Save Profile',
    'settings.languageTitle': 'Language / Bahasa',
    'settings.languageDesc': 'Choose your preferred interface language. Changes apply immediately across the workspace.',
    'settings.appearanceTitle': 'Appearance & Theme',
    'settings.appearanceDesc': 'Dark mode uses low-fatigue slate backgrounds tailored for prolonged creative writing hours.',
    'settings.lightTheme': 'Light Theme',
    'settings.darkTheme': 'Dark Theme',
    'settings.systemTheme': 'System',
    'settings.switchTheme': 'Toggle Light / Dark Mode',
    'settings.widgetsTitle': 'Dashboard Widgets Visibility',
    'settings.widgetsDesc': 'Turn dashboard sections on or off to tailor your workspace focus.',
    'settings.widgetStats': 'Overall Writing Statistics Bar',
    'settings.widgetCompleteness': 'Project Completeness Cards',
    'settings.widgetRecentProjects': 'Recent Projects List',
    'settings.widgetRecentActivity': 'Recent Activity Feed',
    'settings.widgetContinueWriting': 'Continue Writing Recommendation',
    'settings.shortcutsTitle': 'Keyboard Shortcuts',
    'settings.shortcutNewProject': 'New Project modal',
    'settings.shortcutAutoInput': 'Automatic Input',
    'settings.shortcutSearch': 'Global workspace search',
    'settings.shortcutDashboard': 'Go to Dashboard',
    'settings.shortcutEsc': 'Close any active modal',
    'settings.backupTitle': 'Data Backup & Privacy',
    'settings.backupDesc': 'Your manuscripts are saved in Cloudflare D1 and remain strictly private to your account. Keep offline copies anytime using local JSON export and restore.',
    'settings.exportJson': 'Export JSON Backup',
    'settings.restoreJson': 'Restore from JSON File',
    'settings.backupExported': 'JSON workspace backup exported successfully',
    'settings.backupRestored': 'JSON backup restored into your Cloudflare D1 workspace!',
    'settings.backupInvalid': 'Invalid backup file structure',
    'settings.resetData': 'Reset Saved Data',
    'settings.resettingData': 'Resetting...',
    'settings.resetConfirmTitle': 'Reset All Saved Data?',
    'settings.resetConfirmMessage': 'This will permanently delete all projects, chapters, version snapshots, and activities from your Cloudflare D1 workspace. This action cannot be undone.',
    'settings.resetConfirmCta': 'Yes, Reset Everything',
    'settings.assistTitle': 'Writing Assistance & Proofreading',
    'settings.assistDesc': 'Configure sentence autocapitalization and local bilingual proofreading (Bahasa Indonesia & English). Suggestions never overwrite your prose without approval.',
    'settings.autoCapToggle': 'Autocapitalize new sentences & paragraphs',
    'settings.autoCapToggleDesc': 'Follows EYD V for Indonesian and standard sentence rules for English (sentences, paragraphs, and direct quotes only—never Title Case; skips abbreviations like Dr., dr., dkk., and decimals).',
    'settings.proofreadToggle': 'Enable bilingual proofreading checks',
    'settings.proofreadToggleDesc': 'Checks spelling (KBBI/EYD & English), capitalization, spacing, and accidental repeated words locally in your browser.',
    'settings.proofLangLabel': 'Writing & Proofreading Language',
    'settings.dictionaryLabel': 'Custom Ignored Words / Dictionary',
    'settings.dictionaryEmpty': 'No custom ignored words saved yet. Add character names or fictional terms directly from chapter suggestions.',
    'backup.modalTitle': 'Validate & Restore Workspace Backup',
    'backup.validationFailed': 'Backup Validation Failed',
    'backup.validBadge': 'Valid EasyWrite Backup Archive',
    'backup.modeTitle': 'Choose Restore Mode',
    'backup.modeMergeTitle': 'Safe Merge into Existing Workspace',
    'backup.modeMergeDesc': 'Preserves your current stories and merges projects, chapters, snapshots, and media links from the backup.',
    'backup.conflictTitle': 'If a project already exists:',
    'backup.conflictKeepBoth': 'Keep both (add restored copy safely — Recommended)',
    'backup.conflictSkip': 'Skip existing projects (import new projects only)',
    'backup.conflictOverwrite': 'Overwrite matching existing projects',
    'backup.modeReplaceTitle': 'Replace Entire Workspace',
    'backup.modeReplaceDesc': 'Clears current projects, chapters, and snapshots before restoring this archive cleanly.',
    'backup.includeSettings': 'Also restore author & editor preferences from backup',
    'backup.overwriteWarningTitle': 'Confirmation Required Before Overwriting',
    'backup.overwriteWarningReplace': 'Replacing your workspace will overwrite existing projects, chapters, and snapshots in Cloudflare D1.',
    'backup.overwriteWarningMerge': 'Matching projects in your workspace will be replaced with the versions inside this backup file.',
    'backup.confirmOverwriteCheck': 'I confirm that overwriting matching/existing workspace data is intentional.',
    'backup.restoreBtn': 'Confirm & Restore Backup',
    'backup.restoringBtn': 'Restoring Backup...',

    // Export / Print Modal
    'export.title': 'Print & Export Manuscript',
    'export.subtitle': 'Configure cover page, layout & typography, and export as PDF, EPUB e-book, or JSON.',
    'export.printPdf': 'Print / Save as PDF',
    'export.savePdf': 'Save as PDF',
    'export.generatingPdf': 'Generating PDF...',
    'export.pdfSaved': 'PDF downloaded successfully',
    'export.pdfFailed': 'Failed to generate PDF. Please try again.',
    'export.saveEpub': 'Save as EPUB',
    'export.generatingEpub': 'Generating EPUB...',
    'export.epubSaved': 'EPUB e-book downloaded successfully',
    'export.epubFailed': 'Failed to generate EPUB. Please try again.',
    'export.customizeMenu': 'Customize Layout',
    'export.customizeTitle': 'Customize Print, PDF & EPUB Layout',
    'export.customizeReset': 'Reset Defaults',
    'export.customizeGroupPage': 'Page & Cover',
    'export.customizeGroupType': 'Typography & Line Size',
    'export.pageSize': 'Page Size',
    'export.pageSizeA4': 'A4 (210 × 297 mm)',
    'export.pageSizeLetter': 'US Letter (8.5 × 11 in)',
    'export.pageSizeTrade': 'Trade Paperback (6 × 9 in)',
    'export.pageSizeDigest': 'Digest Book (5 × 8 in)',
    'export.margins': 'Page Margins',
    'export.marginNarrow': 'Narrow',
    'export.marginStandard': 'Standard',
    'export.marginWide': 'Wide',
    'export.coverSize': 'Cover Image Size',
    'export.coverSizeFull': 'Full Page',
    'export.coverSizeLarge': 'Large (82%)',
    'export.coverSizeMedium': 'Medium (62%)',
    'export.coverSizeCompact': 'Compact (44%)',
    'export.coverFit': 'Cover Image Fit',
    'export.coverFitCrop': 'Fill / Crop',
    'export.coverFitContain': 'Fit Whole Image',
    'export.fontFamily': 'Font Family',
    'export.chapterDefault': 'Chapter Default',
    'export.fontSize': 'Font Size',
    'export.lineSize': 'Line Spacing (Line Size)',
    'export.paragraphSpacing': 'Paragraph Spacing',
    'export.textAlign': 'Text Alignment',
    'export.firstLineIndent': 'First-Line Indent',
    'export.indentNone': 'None (0 mm)',
    'export.indentSmall': 'Small (3.5 mm)',
    'export.indentBook': 'Book (6.3 mm)',
    'export.showPageNumbers': 'Show page numbers (PDF)',
    'export.chapterPageBreaks': 'Start each chapter on a new page',
    'export.print': 'Print',
    'export.printFallbackHint': 'If your browser blocks the print dialog, use Save as PDF to download a print-ready file.',
    'export.noStoryAvailable': 'Create a story project first to export or print your manuscript.',
    'export.downloadStoryJson': 'Download Story JSON',
    'export.targetStory': 'Target Story:',
    'export.backupJson': 'Workspace Backup JSON',
    'export.restoreJson': 'Restore JSON',
    'export.chapterContentMode': 'Chapter Export Content:',
    'export.modeFull': 'Full Chapter Info',
    'export.modeFullDesc': 'Summary, word count, status, scenes, notes & draft',
    'export.modeDraftOnly': 'Draft Only',
    'export.modeDraftOnlyDesc': 'Clean book layout with chapter titles & draft text only',
    'export.includeCoverPage': 'Use Cover Image as Printout Cover (Page 1)',
    'export.includeImages': 'Include Character Illustrations',
    'export.sections': 'Sections:',
    'export.secOverview': 'Overview',
    'export.secChapters': 'Chapters',
    'export.secCharacters': 'Characters',
    'export.secWorldbuilding': 'Worldbuilding',
    'export.secNotes': 'Notes',
    'export.coverPageBadge': 'Print Cover Page (Page 1 — Full Cover)',
    'export.titlePageBadge': 'Title & Story Information (Page 2)',
    'export.writtenBy': 'Written by',
    'export.chapter': 'Chapter',
    'export.noDraftYet': 'No draft text written for this chapter yet.',
    'export.author': 'Author',
    'export.generated': 'Generated',
    'export.words': 'words',
    'export.completeness': 'Completeness',
    'export.weightShort': 'wt:',
    'export.tiesLabel': 'Ties:',
    'export.storyPremiseTitle': '1. Story Premise & Structure Breakdown',
    'export.chaptersTitle': '2. Chapters & Manuscript Draft',
    'export.charactersTitle': '3. Cast of Characters',
    'export.worldbuildingTitle': '4. Worldbuilding Codex',
    'export.notesTitle': '5. Author Notes',
    'export.pressEsc': 'Press',
    'export.toReturn': 'to return to workspace',
    'export.summaryLabel': 'Summary:',
    'export.notesLabel': 'Notes:',
    'export.scenesLabel': 'Scene Beats:',
    'export.footerCredit': 'Formatted with easywrite — Fiction Writing Workspace',
    'export.storyJsonDownloaded': 'Story JSON exported successfully',
    'export.backupDownloaded': 'Workspace backup JSON downloaded',
  },
  id: {
    // Aksi & Label Umum
    'common.close': 'Tutup',
    'common.cancel': 'Batal',
    'common.confirm': 'Konfirmasi',
    'common.save': 'Simpan',
    'common.saveChanges': 'Simpan Perubahan',
    'common.done': 'Selesai',
    'common.edit': 'Ubah',
    'common.delete': 'Hapus',
    'common.duplicate': 'Duplikat',
    'common.archive': 'Arsipkan',
    'common.unarchive': 'Keluarkan dari Arsip',
    'common.clear': 'Bersihkan',
    'common.retry': 'Coba Lagi',
    'common.undo': 'Urungkan',
    'common.status': 'Status',
    'common.title': 'Judul',
    'common.summary': 'Ringkasan',
    'common.content': 'Isi',
    'common.tags': 'Tag (pisahkan dengan koma)',
    'common.genre': 'Genre',
    'common.words': 'kata',
    'common.wordsShort': 'kata',
    'common.chapterShort': 'Bab',
    'common.in': 'dalam',
    'common.change': 'Ganti',
    'common.crop': 'Potong',
    'common.replace': 'Ganti',
    'common.remove': 'Hapus',

    // Merek & Navigasi
    'brand.subtitle': 'studio fiksi',
    'nav.dashboard': 'Dasbor',
    'nav.projects': 'Proyek',
    'nav.characters': 'Karakter',
    'nav.progress': 'Progres & Aktivitas',
    'nav.settings': 'Pengaturan',
    'nav.quickAutoInput': 'Input Otomatis Cepat',
    'nav.darkMode': 'Mode Gelap',
    'nav.lightMode': 'Mode Terang',
    'nav.signOut': 'Keluar',
    'nav.close': 'Tutup',
    'nav.backToProjects': 'Kembali ke Proyek',
    'nav.backToOverview': 'Kembali ke Ringkasan Proyek',
    'nav.backToDashboard': 'Dasbor',
    'nav.language': 'Bahasa',
    'nav.expandSidebar': 'Perluas bilah samping',
    'nav.collapseSidebar': 'Ciutkan bilah samping',
    'nav.wordsPerDay': 'kata / hari',

    // Header
    'header.searchWorkspace': 'Cari di ruang kerja...',
    'header.autoInput': 'Input Otomatis',
    'header.newProject': 'Proyek Baru',
    'header.exportPrint': 'Ekspor / Cetak Proyek',
    'header.switchToId': 'Ganti bahasa ke Bahasa Indonesia',
    'header.switchToEn': 'Ganti bahasa ke Bahasa Inggris',

    // Autentikasi
    'auth.subtitle': 'Studio Fiksi & Pelacak Progres',
    'auth.desc': 'Masuk dengan Google untuk menyimpan naskah di Cloudflare D1, melindungi sesi dengan kontrol risiko login, dan mengekspor cadangan JSON offline.',
    'auth.cloudTitle': 'Penyimpanan Relasional Cloudflare D1',
    'auth.cloudDesc': 'Proyek, bab, riwayat versi, dan lembar karakter Anda disimpan secara aman per pengguna di Cloudflare D1.',
    'auth.accessTitle': 'Keamanan Login & Manajemen Risiko Sesi',
    'auth.accessDesc': 'Verifikasi sesi server, deteksi perangkat baru, log audit keamanan, kunci otomatis saat diam, dan pencabutan sesi jarak jauh.',
    'auth.privateTitle': 'Cadangan JSON & Ekspor Portabel',
    'auth.privateDesc': 'Ekspor arsip ruang kerja JSON lokal, PDF siap cetak, dan buku digital EPUB kapan saja.',
    'auth.continueGoogle': 'Masuk dengan Google',
    'auth.signingIn': 'Sedang masuk...',
    'auth.signInError': 'Tidak dapat masuk dengan Google. Silakan coba lagi.',

    // Dasbor
    'dash.emptyTitle': 'Cerita Anda berikutnya dimulai di sini',
    'dash.emptyDesc': 'easywrite membantu penulis fiksi mengelola naskah, memetakan hubungan antarkarakter, dan mengukur kelengkapan cerita secara rapi tanpa gangguan.',
    'dash.createFirst': 'Buat Proyek Pertama Anda',
    'dash.nextMilestone': 'Langkah Menulis yang Disarankan',
    'dash.quickLog': 'Catat Cepat',
    'dash.totalStories': 'Total Cerita',
    'dash.completed': 'selesai',
    'dash.activeStories': 'Cerita Aktif',
    'dash.inActiveDrafting': 'Sedang dikerjakan',
    'dash.avgCompleteness': 'Rata-rata Kelengkapan',
    'dash.acrossAllArcs': 'Dari seluruh cerita',
    'dash.totalWords': 'Total Kata',
    'dash.inManuscripts': 'Dalam seluruh naskah',
    'dash.thisWeek': 'Minggu Ini',
    'dash.wordsPenned': 'Kata tertulis',
    'dash.writingStreak': 'Streak Bekerja',
    'dash.day': 'Hari',
    'dash.days': 'Hari',
    'dash.steadyRhythm': 'Ritme terjaga',
    'streak.paneTitle': 'Progres Streak Masuk & Bekerja',
    'streak.paneSubtitle': 'Dihitung otomatis berdasarkan catatan hari masuk dan sesi menulis Anda yang sebenarnya.',
    'streak.workingTitle': 'Streak Bekerja',
    'streak.loginTitle': 'Streak Masuk',
    'streak.bestLabel': 'Terbaik:',
    'streak.totalWorkDays': 'hari bekerja',
    'streak.totalLoginDays': 'hari masuk',
    'streak.workedToday': 'Sudah bekerja hari ini',
    'streak.writeToKeep': 'Kerjakan hari ini agar streak berlanjut',
    'streak.startToday': 'Tulis atau sunting hari ini untuk memulai',
    'streak.loggedInToday': 'Sudah masuk hari ini',
    'streak.notLoggedInToday': 'Belum masuk hari ini',
    'streak.last7Days': '7 Hari Terakhir',
    'streak.today': 'Hari ini',
    'streak.legendWorked': 'Masuk & bekerja',
    'streak.legendLoginOnly': 'Hanya masuk',
    'streak.legendInactive': 'Tidak aktif',
    'streak.dailyGoalTitle': 'Target Menulis Hari Ini',
    'streak.goalReached': 'Target harian tercapai!',
    'streak.loginShort': 'Masuk:',
    'streak.viewDetails': 'Lihat Aktivitas',
    'settings.widgetStreak': 'Panel Progres Streak Masuk & Bekerja',
    'dash.projectCompleteness': 'Kelengkapan Proyek',
    'dash.derivedAuto': 'Dihitung otomatis berdasarkan pencapaian cerita',
    'dash.overallProgress': 'Progres Keseluruhan',
    'dash.chapters': 'bab',
    'dash.recentProjects': 'Proyek Terbaru',
    'dash.viewAllProjects': 'Lihat Semua Proyek',
    'dash.recentActivity': 'Aktivitas Terbaru',
    'dash.allHistory': 'Semua Riwayat',
    'dash.words': 'kata',
    'dash.noPremiseYet': 'Belum ada premis cerita yang ditulis.',

    // Daftar Proyek
    'proj.searchPlaceholder': 'Cari proyek berdasarkan judul, genre, atau tag...',
    'proj.status': 'Status:',
    'proj.allStatuses': 'Semua Status',
    'proj.genre': 'Genre:',
    'proj.allGenres': 'Semua Genre',
    'proj.viewingArchived': 'Menampilkan Arsip',
    'proj.showArchived': 'Tampilkan Arsip',
    'proj.sort': 'Urutkan:',
    'proj.sortUpdated': 'Terakhir Diperbarui',
    'proj.sortCreated': 'Paling Baru Dibuat',
    'proj.sortAlpha': 'Berdasarkan Abjad',
    'proj.sortHigh': 'Progres Tertinggi',
    'proj.sortLow': 'Progres Terendah',
    'proj.archivedBanner': 'Sedang menampilkan proyek cerita yang diarsipkan',
    'proj.backToActive': 'Kembali ke Proyek Aktif',
    'proj.noMatchTitle': 'Tidak ada proyek yang sesuai filter',
    'proj.noMatchDesc': 'Coba ubah kata kunci pencarian, sesuaikan filter status, atau buat cerita baru.',
    'proj.resetFilters': 'Atur Ulang Filter',
    'proj.overallCompleteness': 'Total Kelengkapan',
    'proj.progress': 'Progres',
    'proj.open': 'Buka',
    'proj.updated': 'Diperbarui',
    'proj.noDescription': 'Belum ada deskripsi.',
    'proj.gridView': 'Tampilan kisi',
    'proj.listView': 'Tampilan daftar',
    'proj.favorite': 'Favorit',
    'proj.markFavorite': 'Tandai sebagai favorit',
    'proj.removeFavorite': 'Hapus dari favorit',
    'proj.duplicateProject': 'Duplikat proyek',
    'proj.deleteProject': 'Hapus proyek',
    'proj.deleteTitle': 'Hapus Proyek Cerita?',
    'proj.deleteConfirm': 'Hapus Proyek',
    'proj.noSelected': 'Belum ada proyek yang dipilih.',
    'proj.updateCoverTitle': 'Perbarui Sampul Proyek',
    'proj.updateCoverHint': 'Klik untuk memperbarui gambar sampul proyek',
    'proj.coverUpdated': 'Gambar sampul berhasil diperbarui',
    'proj.coverRemoved': 'Gambar sampul dihapus',
    'proj.bookCoverRatio': 'Sampul Buku 512×800 px',
    'proj.chsShort': 'bab',
    'proj.charsShort': 'karakter',

    // Tab Detail Proyek
    'tab.overview': 'Ringkasan',
    'tab.plot': 'Plot & Rincian',
    'tab.chapters': 'Bab',
    'tab.characters': 'Karakter',
    'tab.worldbuilding': 'Dunia Cerita',
    'tab.notes': 'Catatan',
    'tab.settings': 'Pengaturan',
    'status.saving': 'Menyimpan...',
    'status.saved': 'Tersimpan',
    'status.retrySave': 'Coba simpan lagi',
    'status.unableToSave': 'Gagal menyimpan',
    'status.unsavedChanges': 'Perubahan belum disimpan...',
    'example.badge': 'Contoh',
    'example.storyBadge': 'Cerita Contoh',

    // Tab Plot & Rincian
    'plot.title': 'Plot Cerita & Rincian Alur',
    'plot.subtitle': 'Tulis garis besar alur cerita Anda secara menyeluruh, lalu pecah menjadi poin-poin plot terstruktur yang terhubung langsung dengan bab.',
    'plot.masterPlotTitle': 'Plot Utama Cerita',
    'plot.masterPlotDesc': 'Tulis garis besar alur secara lengkap dari pembuka hingga klimaks dan penyelesaian. Tersimpan otomatis ke Cloudflare D1.',
    'plot.masterPlotPlaceholder': 'Tulis alur cerita lengkap Anda di sini—babak utama, kejutan alur, konflik inti, titik balik karakter, hingga akhir cerita...',
    'plot.breakdownTitle': 'Rincian Plot & Tautan Bab',
    'plot.breakdownSubtitle': 'Pecah plot utama menjadi poin-poin adegan yang terstruktur, lalu hubungkan setiap poin dengan bab terkait.',
    'plot.addBeat': 'Tambah Poin Plot',
    'plot.newBeatTitle': 'Poin Plot Baru',
    'plot.beatTitle': 'Judul Poin Plot',
    'plot.beatTitlePlaceholder': 'cth. Insiden Pemicu: Kebakaran Arsip',
    'plot.actLabel': 'Babak / Alur Cerita',
    'plot.statusLabel': 'Status Poin',
    'plot.linkChapterLabel': 'Hubungkan dengan Bab',
    'plot.unlinkedOption': 'Belum dihubungkan dengan bab',
    'plot.summaryLabel': 'Ringkasan Poin Plot',
    'plot.summaryPlaceholder': 'Apa yang terjadi pada bagian plot ini? Bagaimana peristiwa ini menggerakkan cerita?',
    'plot.conflictLabel': 'Konflik / Ketegangan (Opsional)',
    'plot.conflictPlaceholder': 'Hambatan atau ketegangan apa yang muncul di sini?',
    'plot.outcomeLabel': 'Dampak / Titik Balik (Opsional)',
    'plot.outcomePlaceholder': 'Bagaimana poin ini mengubah arah cerita?',
    'plot.saveBeat': 'Simpan Poin Plot',
    'plot.allActs': 'Semua Babak',
    'plot.filterAll': 'Semua Poin',
    'plot.filterLinked': 'Terhubung dengan Bab',
    'plot.filterUnlinked': 'Belum Terhubung',
    'plot.totalBeats': 'Poin Plot',
    'plot.linkedBeats': 'Terhubung dengan Bab',
    'plot.unlinkedBeats': 'Belum Terhubung',
    'plot.openChapter': 'Buka Bab',
    'plot.createChapter': 'Buat Bab dari Poin Ini',
    'plot.linkedTo': 'Terhubung dengan',
    'plot.notLinked': 'Belum terhubung',
    'plot.noBeatsTitle': 'Belum ada rincian poin plot',
    'plot.noBeatsDesc': 'Pecah plot utama Anda menjadi babak dan titik balik penting, lalu hubungkan langsung dengan setiap bab.',
    'plot.addFirstBeat': 'Tambah Poin Plot Pertama',
    'plot.noMatchFilter': 'Tidak ada poin plot yang sesuai dengan filter saat ini.',
    'plot.moveUp': 'Geser poin ke atas',
    'plot.moveDown': 'Geser poin ke bawah',
    'plot.editBeatTitle': 'Ubah poin plot',
    'plot.deleteBeatTitle': 'Hapus Poin Plot?',
    'plot.deleteBeatConfirm': 'Hapus Poin Plot',
    'plot.linkedPlotBeats': 'Poin Plot Terhubung',
    'plot.manageInPlot': 'Kelola di Plot',
    'plot.noLinkedPlotBeats': 'Belum ada poin plot yang dihubungkan dengan bab ini.',
    'plot.exportPlotTitle': '1B. Plot Utama & Rincian Alur',
    'plot.viewFlow': 'Diagram Alur',
    'plot.viewList': 'Tampilan Daftar',
    'plot.flowHint': 'Tarik titik penghubung plot ke bab untuk menautkan · Geser kartu untuk mengatur tata letak',
    'plot.flowConnectingPlot': 'Lepaskan pada kartu bab untuk menghubungkan, atau klik kartu bab tujuan',
    'plot.flowConnectingChapter': 'Lepaskan pada kartu poin plot untuk menghubungkan, atau klik kartu plot tujuan',
    'plot.flowCancelConnect': 'Batal',
    'plot.flowZoomIn': 'Perbesar',
    'plot.flowZoomOut': 'Perkecil',
    'plot.flowFitView': 'Sesuaikan Layar',
    'plot.flowAutoArrange': 'Rapikan Otomatis',
    'plot.flowExpandCanvas': 'Perluas Kanvas',
    'plot.flowCompactCanvas': 'Ukuran Standar',
    'plot.flowColumnPlots': 'Rincian Plot',
    'plot.flowColumnChapters': 'Bab Naskah',
    'plot.flowLinkedSummary': 'terhubung',
    'plot.flowUnlinkEdge': 'Putuskan tautan',
    'plot.flowConnectHandle': 'Tarik untuk menghubungkan dengan bab',
    'plot.flowChapterHandle': 'Lepaskan poin plot di sini atau tarik menuju poin plot',
    'plot.flowNoChapters': 'Belum ada bab. Buat bab dari poin plot atau tambahkan melalui tab Bab.',
    'plot.flowBeatsLinked': 'poin plot',
    'plot.flowBeatLinked': 'poin plot',
    'plot.flowNoBeatsLinked': 'Belum terhubung',
    'plot.flowQuickAddChapter': 'Buka Tab Bab',
    'plot.flowEditBeat': 'Ubah poin plot',
    'export.secPlot': 'Plot',

    // Tab Menulis / Bab
    'writing.title': 'Ruang Kerja Bab & Draf',
    'writing.subtitle': 'Tulis draf bab langsung pada editor lebar di bawah ini. Jumlah kata dan persentase target akan diperbarui secara otomatis saat Anda mengetik.',
    'writing.addChapter': 'Tambah Bab',
    'writing.combinedProgress': 'Total Progres Target Kata Bab',
    'writing.newChapter': 'Bab Cerita Baru',
    'writing.chapterTitle': 'Judul Bab',
    'writing.chapterTitlePlaceholder': 'cth. Bara Api di Trowulan',
    'writing.targetWordCount': 'Target Jumlah Kata',
    'writing.chapterSummary': 'Ringkasan / Garis Besar Bab',
    'writing.chapterSummaryPlaceholder': 'Apa yang terjadi dalam bab ini? Siapa saja yang terlibat dan perubahan apa yang terjadi?',
    'writing.saveChapter': 'Simpan Bab',
    'writing.cancel': 'Batal',
    'writing.writeDraft': 'Tulis Draf',
    'writing.hideDraft': 'Tutup Draf',
    'writing.chapterDraft': 'Bab',
    'writing.draftLabel': 'Draf',
    'writing.achieved': 'tercapai',
    'writing.expandHeight': 'Perluas Editor',
    'writing.standardHeight': 'Ukuran Standar',
    'writing.save': 'Simpan',
    'writing.autoSaving': 'Menyimpan otomatis...',
    'writing.authorNotes': 'Catatan Penulis:',
    'writing.scenes': 'Adegan',
    'writing.scene': 'Adegan',
    'writing.addScene': 'Tambah Adegan',
    'writing.newSceneBeat': 'Adegan Baru',
    'writing.sceneTitlePlaceholder': 'Judul adegan',
    'writing.sceneWordsPlaceholder': 'Target / jumlah kata',
    'writing.sceneSummaryPlaceholder': 'Ringkasan adegan / peristiwa utama...',
    'writing.noScenes': 'Belum ada adegan yang dibuat. Anda dapat langsung menulis pada editor draf bab di atas atau memecah alur menjadi beberapa adegan.',
    'writing.closeWorkspace': 'Tutup Ruang Bab',
    'writing.noChaptersTitle': 'Belum ada bab dalam cerita ini',
    'writing.noChaptersDesc': 'Mulai dengan membuat Bab 1 untuk membuka editor draf lebar dengan penghitungan kata otomatis.',
    'writing.addFirstChapter': 'Tambah Bab Pertama',
    'writing.saveChanges': 'Simpan Perubahan',
    'writing.currentWordCount': 'Jumlah Kata Saat Ini',
    'writing.autoCountedHint': '(Dihitung otomatis dari draf)',
    'writing.syncedLiveDraft': 'kata (tersinkronisasi langsung dengan draf bab)',
    'writing.editingChapter': 'Mengubah Bab',
    'writing.editMetaTitle': 'Ubah informasi bab',
    'writing.deleteChapterTitle': 'Hapus Bab?',
    'writing.deleteChapterConfirm': 'Hapus Bab',
    'writing.chars': 'karakter',
    'writing.para': 'paragraf',
    'writing.paras': 'paragraf',
    'writing.revisionMemoPlaceholder': 'Daftar periksa pribadi untuk tahap revisi berikutnya (tulis naskah draf bab pada Editor Draf utama)',
    'writing.draftPlaceholderSuffix': 'Jumlah kata dan progres target akan diperbarui otomatis saat Anda mengetik, serta draf tersimpan aman ke Cloudflare D1.',
    'editor.undo': 'Urungkan',
    'editor.redo': 'Ulangi',
    'editor.bold': 'Tebal (Ctrl+B)',
    'editor.italic': 'Miring (Ctrl+I)',
    'editor.underline': 'Garis Bawah (Ctrl+U)',
    'editor.strike': 'Coret',
    'editor.clearFormat': 'Hapus format',
    'editor.alignLeft': 'Rata Kiri',
    'editor.alignCenter': 'Rata Tengah',
    'editor.alignRight': 'Rata Kanan',
    'editor.alignJustify': 'Rata Kiri-Kanan',
    'editor.lineSpacing': 'Spasi baris',
    'editor.paraSpacing': 'Jarak paragraf',
    'editor.paraCompact': 'Rapat',
    'editor.paraNormal': 'Normal',
    'editor.paraRelaxed': 'Longgar',
    'editor.autoIndent': 'Indentasi Enter',
    'editor.indentOff': '0px (Nonaktif)',
    'editor.indentAuto': '6px (Otomatis)',
    'editor.bulletList': 'Daftar berpoin',
    'editor.numberedList': 'Daftar bernomor',
    'editor.quote': 'Kutipan',
    'editor.increaseIndent': 'Tambah indentasi',
    'editor.decreaseIndent': 'Kurangi indentasi',
    'editor.fontSerif': 'Serif',
    'editor.fontSans': 'Sans',
    'editor.fontMono': 'Mono',
    'editor.revisionMemo': 'Catatan Revisi Pribadi (Hanya metadata — tidak ditampilkan sebagai draf)',
    'writing.saveChapterAction': 'Simpan Bab',
    'writing.finishChapter': 'Selesaikan Bab',
    'writing.unsavedDraftBadge': 'Draf lokal belum disimpan',
    'writing.draftWordLabel': 'Draf saat ini',
    'writing.savedChapterWordsLabel': 'Bab tersimpan',
    'writing.totalSavedWordsLabel': 'Total kata naskah tersimpan',
    'writing.unsavedDiffHint': 'Perubahan draf sementara tersimpan di browser dan belum dihitung ke total naskah hingga Anda menekan Simpan Bab atau Selesaikan Bab.',
    'writing.recoverTitle': 'Draf sesi sebelumnya dipulihkan secara lokal',
    'writing.recoverDesc': 'Tulisan yang belum sempat disimpan dipulihkan aman dari sesi sebelumnya dan belum masuk ke hitungan kata tersimpan.',
    'writing.recoverKeep': 'Lanjutkan Edit Draf',
    'writing.recoverDiscard': 'Buang Draf Belum Disimpan',
    'writing.discardDraft': 'Buang Draf',
    'writing.chapterSavedToast': 'Bab disimpan ke Cloudflare D1',
    'writing.chapterFinishedToast': 'Bab diselesaikan dan disimpan ke Cloudflare D1',
    'writing.lastSavedAt': 'Terakhir disimpan:',
    'editor.autoCap': 'Kapital Otomatis',
    'editor.autoCapDesc': 'Kapitalisasi awal kalimat & petikan langsung sesuai EYD V / Inggris',
    'editor.proofreading': 'Pemeriksa Teks',
    'editor.proofLangAuto': 'Otomatis',
    'editor.proofLangEn': 'EN',
    'editor.proofLangId': 'ID',
    'editor.checkWriting': 'Periksa Tulisan',
    'proof.title': 'Saran Ejaan & Penulisan',
    'proof.empty': 'Tidak ditemukan kesalahan ejaan, kapitalisasi, atau spasi yang mencolok pada bab ini.',
    'proof.accept': 'Terapkan',
    'proof.ignore': 'Abaikan',
    'proof.addDict': 'Tambah ke kamus',
    'proof.reviewOnly': 'Catatan tinjau',

    // Riwayat Versi Bab
    'history.button': 'Riwayat',
    'history.title': 'Riwayat Versi Bab',
    'history.subtitle': 'Tinjau dan pulihkan cuplikan tulisan yang tersimpan otomatis dari sesi sebelumnya maupun yang Anda simpan secara manual.',
    'history.saveSnapshot': 'Simpan Cuplikan',
    'history.savingSnapshot': 'Menyimpan...',
    'history.labelPlaceholder': 'Label cuplikan opsional (cth. Sebelum revisi akhir)',
    'history.savedSnapshots': 'Daftar Cuplikan Tersimpan',
    'history.currentLive': 'Draf Aktif Saat Ini',
    'history.noSnapshotsTitle': 'Belum ada cuplikan versi untuk bab ini',
    'history.noSnapshotsDesc': 'Cuplikan akan disimpan secara otomatis saat Anda menulis di berbagai sesi, atau Anda dapat menyimpan titik simpan manual kapan saja.',
    'history.sourceAuto': 'Simpan Otomatis Sesi',
    'history.sourceManual': 'Titik Simpan Manual',
    'history.sourceRestoreBackup': 'Cadangan Sebelum Pemulihan',
    'history.previewTab': 'Pratinjau Format',
    'history.compareTab': 'Bandingkan dengan Saat Ini',
    'history.restoreBtn': 'Pulihkan Versi Ini',
    'history.restoring': 'Memulihkan...',
    'history.restoreConfirmTitle': 'Pulihkan Cuplikan Bab?',
    'history.restoreConfirmMsg': 'Draf aktif Anda saat ini akan dicadangkan otomatis sebelum isi editor diganti dengan versi terpilih.',
    'history.restoreConfirmCta': 'Ya, Pulihkan Versi',
    'history.deleteSnapshot': 'Hapus cuplikan',
    'history.snapshotSavedToast': 'Cuplikan bab berhasil disimpan ke Riwayat Versi',
    'history.snapshotRestoredToast': 'Bab berhasil dipulihkan dari cuplikan (draf sebelumnya dicadangkan)',
    'history.snapshotDeletedToast': 'Cuplikan dihapus dari Riwayat Versi',
    'history.emptyDraftSnapshot': 'Draf kosong pada cuplikan ini.',
    'history.diffAdded': 'Di cuplikan (akan dipulihkan)',
    'history.diffRemoved': 'Di draf saat ini (akan diganti)',
    'history.diffIdentical': 'Isi cuplikan ini sama persis dengan draf aktif Anda saat ini.',
    'history.sameWords': 'Jumlah kata sama',
    'history.loading': 'Memuat riwayat versi...',

    // Tab Ringkasan
    'overview.overallTitle': 'Total Kelengkapan Cerita',
    'overview.calculatedFrom': 'Dihitung dari',
    'overview.storyComponents': 'komponen cerita',
    'overview.manuscriptWords': 'Kata Naskah:',
    'overview.chaptersTracked': 'Bab Tercatat:',
    'overview.charactersMapped': 'Karakter Tercatat:',
    'overview.recommendedNext': 'Langkah Selanjutnya yang Disarankan',
    'overview.logQuickUpdate': 'Catat Pembaruan Cepat',
    'overview.premiseArt': 'Premis Naskah & Sampul Buku',
    'overview.replaceCover': 'Ganti Gambar Sampul',
    'overview.uploadCover': 'Unggah Gambar Sampul',
    'overview.changeCover': 'Ganti Sampul',
    'overview.targetLabel': 'Target:',
    'overview.premisePlaceholder': 'Tulis premis, sinopsis, atau ringkasan singkat cerita di sini (tersimpan otomatis)...',
    'overview.keyCharacters': 'Karakter Utama & Daftar Pemeran',
    'overview.keyCharactersDesc': 'Ilustrasi karakter, peran, serta motivasi masing-masing tokoh.',
    'overview.manageCast': 'Kelola Daftar Karakter',
    'overview.noCharactersYet': 'Belum ada karakter yang ditambahkan. Buka tab Karakter untuk mulai mencatat tokoh cerita Anda.',
    'overview.noNotes': 'Belum ada catatan',
    'overview.componentBreakdown': 'Rincian Komponen Cerita',
    'overview.componentBreakdownDesc': 'Sistem pembobotan untuk mengukur kemajuan setiap tahap penulisan fiksi Anda.',
    'overview.weightLabel': 'bobot',
    'overview.adjustWeights': 'Atur Bobot & Pengaturan',
    'overview.openTracker': 'Buka Pelacak Bab',
    'overview.storyActivity': 'Riwayat Aktivitas Cerita',
    'overview.updatesRecorded': 'pembaruan tercatat',
    'overview.noActivityYet': 'Belum ada aktivitas yang tercatat untuk proyek ini.',
    'overview.coverModalTitle': 'Perbarui Sampul Cerita',

    // Tab Karakter & Tampilan Karakter Global
    'char.title': 'Lembar Karakter & Alur Tokoh',
    'char.subtitle': 'Kelola motivasi, kekurangan, rahasia, serta dinamika hubungan antarkarakter.',
    'char.globalTitle': 'Daftar Karakter & Tokoh Cerita',
    'char.globalSubtitle': 'Ringkasan seluruh protagonis, antagonis, dan karakter pendukung di seluruh ruang kerja Anda.',
    'char.totalCharacters': 'Total Karakter',
    'char.addCharacter': 'Tambah Karakter',
    'char.createCharacter': 'Buat Karakter',
    'char.cardsView': 'Tampilan Kartu',
    'char.mapView': 'Peta Jaringan Hubungan',
    'char.searchPlaceholder': 'Cari karakter berdasarkan nama, sifat, atau peran...',
    'char.role': 'Peran:',
    'char.allRoles': 'Semua Peran',
    'char.story': 'Cerita:',
    'char.allStories': 'Semua Cerita',
    'char.mapTitle': 'Peta Hubungan & Keterkaitan Tokoh',
    'char.mapSubtitle': 'Visualisasi bagaimana setiap karakter berinteraksi, bersekutu, berkonflik, dan saling memengaruhi.',
    'char.nodesMapped': 'Tokoh Dipetakan',
    'char.backToCards': 'Kembali ke Kartu',
    'char.noOutgoingRels': 'Belum ada hubungan karakter yang dicatat.',
    'char.castDefault': 'Tokoh',
    'char.castMember': 'Tokoh Cerita',
    'char.look': 'Penampilan:',
    'char.goal': 'Tujuan:',
    'char.conflict': 'Konflik:',
    'char.keyTies': 'Hubungan Utama',
    'char.tiesLogged': 'hubungan tercatat',
    'char.editSheet': 'Ubah Profil',
    'char.editProfile': 'Ubah Profil',
    'char.viewSheet': 'Lihat Profil',
    'char.noCharactersTitle': 'Belum ada karakter ditemukan',
    'char.noCharactersDesc': 'Tambahkan protagonis, antagonis, dan karakter pendukung untuk mulai memetakan perkembangan tokoh.',
    'char.noGlobalDesc': 'Pilih proyek dari ruang kerja atau ubah kata kunci pencarian Anda.',
    'char.noVisualDesc': 'Belum ada deskripsi visual.',
    'char.editModalTitle': 'Ubah Karakter',
    'char.createModalTitle': 'Buat Profil Karakter',
    'char.sec1': '1. Identitas Dasar & Ilustrasi',
    'char.portraitLabel': 'Ilustrasi / Potret Karakter',
    'char.portraitHint': 'Unggah gambar karakter (JPG, PNG, WEBP · Maks. 10 MB). Dapat dipratinjau, dipotong, dan diatur posisinya.',
    'char.portraitRatio': 'Potret Persegi 1:1',
    'char.fullName': 'Nama Lengkap *',
    'char.roleInStory': 'Peran dalam Cerita',
    'char.nickname': 'Julukan / Gelar',
    'char.ageGender': 'Usia / Jenis Kelamin',
    'char.occupation': 'Pekerjaan / Jabatan',
    'char.sec2': '2. Penampilan & Psikologi',
    'char.appearance': 'Penampilan Fisik',
    'char.appearancePlaceholder': 'Tinggi badan, perawakan, bekas luka, gaya berpakaian, kebiasaan khas...',
    'char.personality': 'Kepribadian & Kekurangan',
    'char.personalityPlaceholder': 'Tenang, sinis, sangat setia, cenderung menutup diri...',
    'char.sec3': '3. Perkembangan Tokoh & Rahasia',
    'char.goalsMotivation': 'Tujuan Utama & Motivasi',
    'char.goalsPlaceholder': 'Apa yang sangat mereka inginkan? Mengapa hal itu begitu penting bagi mereka?',
    'char.conflictLabel': 'Konflik Internal / Eksternal',
    'char.conflictPlaceholder': 'Hambatan apa yang menghalangi mereka? Apa pergulatan batin mereka?',
    'char.arcLabel': 'Perkembangan Karakter',
    'char.arcPlaceholder': 'Dari pembunuh dingin menjadi pelindung dinasti',
    'char.secretsLabel': 'Rahasia Tersembunyi',
    'char.secretsPlaceholder': 'Mengetahui bahwa pewaris sah masih hidup',
    'char.sec4': '4. Hubungan Antarkarakter',
    'char.linkCharacter': 'Pilih Karakter Terkait...',
    'char.relTypePlaceholder': 'Jenis (cth. Rival, Sekutu, Saudara)',
    'char.relDescPlaceholder': 'Detail atau dinamika hubungan',
    'char.addTie': 'Tambah Hubungan',
    'char.basicProfile': 'Profil Dasar',
    'char.keyRelationships': 'Hubungan Utama:',
    'char.changeImage': 'Ganti gambar',
    'char.uploadImage': 'Unggah gambar',
    'char.narrativeArcConflicts': 'Perkembangan Tokoh & Konflik',
    'char.goalsHeading': 'Tujuan & Motivasi',
    'char.noGoalEntered': 'Belum ada tujuan yang dicatat.',
    'char.conflictHeading': 'Konflik & Hambatan',
    'char.noConflictEntered': 'Belum ada konflik yang dicatat.',
    'char.tiesHeading': 'Hubungan & Dinamika Antartokoh',
    'char.noRelsForChar': 'Belum ada hubungan yang dicatat untuk karakter ini.',
    'char.removeTitle': 'Hapus Karakter?',
    'char.removeConfirm': 'Hapus Karakter',
    'char.duplicateTooltip': 'Duplikat karakter',
    'char.deleteTooltip': 'Hapus karakter',
    'char.graphTabLabel': 'Graf Hubungan',
    'char.cardsTabLabel': 'Tampilan Kartu',
    'char.graphHint': 'Seret dari titik hubung karakter ke karakter lain untuk menautkan · Seret kartu untuk mengatur posisi',
    'char.graphConnecting': 'Lepaskan pada karakter lain atau klik kartu karakter untuk menentukan jenis hubungan',
    'char.graphTiesCount': 'hubungan',
    'char.graphConnectBtn': 'Hubungkan',
    'char.graphConnectHandle': 'Seret untuk menghubungkan ke karakter lain',
    'char.graphCreateTitle': 'Tentukan Hubungan Karakter',
    'char.graphEditTitle': 'Ubah Tautan Hubungan',
    'char.graphTypeLabel': 'Jenis Hubungan',
    'char.graphCustomTypePlaceholder': 'Atau tulis jenis khusus (cth. Pengawal, Mantan Pasangan)',
    'char.graphDescLabel': 'Dinamika / Catatan (Opsional)',
    'char.graphDescPlaceholder': 'Jelaskan ikatan, sejarah, ketegangan, atau rahasia mereka...',
    'char.graphMutualLabel': 'Buat juga tautan balik',
    'char.graphSaveLink': 'Buat Hubungan',
    'char.graphUpdateLink': 'Simpan Perubahan',
    'char.graphRemoveLink': 'Hapus Hubungan',
    'char.graphAllTypes': 'Semua Hubungan',
    'char.graphOtherTypes': 'Khusus',
    'char.graphOutgoing': 'keluar',
    'char.graphIncoming': 'masuk',
    'char.graphNeedTwoHint': 'Tambahkan minimal satu karakter lagi untuk menyeret dan menautkan hubungan antar tokoh.',
    'char.graphLinkCreatedToast': 'Hubungan karakter berhasil ditautkan',
    'char.graphLinkUpdatedToast': 'Hubungan karakter diperbarui',
    'char.graphLinkRemovedToast': 'Tautan hubungan dihapus',
    'relType.Ally': 'Sekutu',
    'relType.Rival': 'Rival',
    'relType.Enemy': 'Musuh',
    'relType.Family': 'Keluarga',
    'relType.Romantic': 'Romantis',
    'relType.Mentor': 'Mentor',
    'relType.Betrayal': 'Pengkhianatan',
    'relType.Secret': 'Rahasia',

    // Tab Dunia Cerita
    'world.title': 'Ensiklopedia Dunia Cerita & Latar',
    'world.subtitle': 'Catat sistem sihir, geografi kerajaan, linimasa sejarah, serta politik faksi dalam cerita Anda.',
    'world.addEntry': 'Tambah Entri Dunia',
    'world.addFirstEntry': 'Tambah Entri Dunia Pertama',
    'world.searchPlaceholder': 'Cari detail dunia berdasarkan judul, isi, atau tag...',
    'world.category': 'Kategori:',
    'world.categoryLabel': 'Kategori',
    'world.allCategories': 'Semua Kategori',
    'world.editEntryTitle': 'Ubah Entri Dunia Cerita',
    'world.newEntryTitle': 'Entri Dunia Cerita Baru',
    'world.titlePlaceholder': 'cth. Benteng Bata Merah Trowulan',
    'world.contentLabel': 'Isi / Detail Latar',
    'world.contentPlaceholder': 'Jelaskan makna penting, kondisi geografis, aturan, atau asal-usul sejarahnya...',
    'world.tagsPlaceholder': 'Ibu Kota, Kanal, Kuno',
    'world.saveEntry': 'Simpan Entri',
    'world.noEntriesTitle': 'Belum ada entri dunia cerita',
    'world.noEntriesDesc': 'Tambahkan hukum dunia, kota kuno, faksi, atau prinsip sihir dan teknologi cerita Anda.',
    'world.deleteTitle': 'Hapus Entri Dunia?',
    'world.deleteConfirm': 'Hapus Entri',
    'world.editTooltip': 'Ubah entri',
    'world.deleteTooltip': 'Hapus entri',

    // Tab Catatan
    'notes.title': 'Catatan Cerita & Gagasan',
    'notes.subtitle': 'Simpan catatan tempo alur, potongan dialog, rencana revisi draf, serta referensi riset.',
    'notes.newNote': 'Catatan Baru',
    'notes.editNote': 'Ubah Catatan',
    'notes.addFirstNote': 'Tambah Catatan Pertama',
    'notes.searchPlaceholder': 'Cari catatan...',
    'notes.pin': 'Sematkan catatan di atas',
    'notes.unpin': 'Lepas sematan catatan',
    'notes.editTooltip': 'Ubah catatan',
    'notes.deleteTooltip': 'Hapus catatan',
    'notes.noNotesTitle': 'Belum ada catatan dalam cerita ini',
    'notes.noNotesDesc': 'Tulis gagasan adegan, potongan dialog karakter, atau daftar target revisi Anda.',
    'notes.titlePlaceholder': 'cth. Periksa ulang dialog pada Bab 9',
    'notes.contentPlaceholder': 'Tulis isi catatan di sini...',
    'notes.tagsPlaceholder': 'Draf, Tempo, Revisi',
    'notes.pinCheckbox': 'Sematkan di bagian atas daftar catatan',
    'notes.saveNote': 'Simpan Catatan',
    'notes.untitled': 'Catatan Tanpa Judul',
    'notes.deleteTitle': 'Hapus Catatan?',
    'notes.deleteConfirm': 'Hapus Catatan',

    // Tab Pengaturan Proyek
    'projSettings.autoSaveNotice': 'Perubahan tersimpan otomatis ke ruang kerja Cloudflare D1 Anda.',
    'projSettings.savedToast': 'Pengaturan proyek berhasil disimpan',
    'projSettings.secA': 'A. Informasi Umum Cerita',
    'projSettings.titleLabel': 'Judul *',
    'projSettings.subtitleLabel': 'Subjudul / Slogan',
    'projSettings.premiseLabel': 'Premis / Deskripsi',
    'projSettings.coverLabel': 'Gambar Sampul Proyek',
    'projSettings.coverHint': 'Unggah gambar sampul buku (512×800 px · JPG, PNG, WEBP · Maks. 10 MB). Dapat dipratinjau, dipotong, diperbesar, dan diatur posisinya.',
    'projSettings.secB': 'B. Target & Ritme Menulis',
    'projSettings.targetWords': 'Target Kata',
    'projSettings.targetChapters': 'Target Bab',
    'projSettings.dailyGoal': 'Target Harian (Kata)',
    'projSettings.completionDate': 'Target Tanggal Selesai',
    'projSettings.secC': 'C. Tahap Pengerjaan Cerita',
    'projSettings.secD': 'D. Bobot Penghitungan Kelengkapan',
    'projSettings.totalWeight': 'Total Bobot:',
    'projSettings.balanced': '(Seimbang)',
    'projSettings.recommended100': '(Disarankan: 100%)',
    'projSettings.weightsDesc': 'Atur persentase bobot untuk setiap tahap pengerjaan cerita. Total kelengkapan proyek akan dihitung secara otomatis berdasarkan bobot ini.',
    'projSettings.currentCompletion': 'Kelengkapan Saat Ini:',
    'projSettings.weight': 'Bobot:',
    'projSettings.manualOverride': 'Atur Manual:',
    'projSettings.saveAll': 'Simpan Semua Pengaturan',
    'projSettings.secE': 'E. Zona Berbahaya',
    'projSettings.dupTitle': 'Duplikat Proyek',
    'projSettings.dupDesc': 'Buat salinan lengkap cerita ini beserta seluruh karakter, bab, dan catatan kerangkanya.',
    'projSettings.archiveTitle': 'Arsipkan Proyek',
    'projSettings.unarchiveTitle': 'Keluarkan Proyek dari Arsip',
    'projSettings.archiveDesc': 'Sembunyikan proyek ini dari tampilan dasbor aktif tanpa menghapus data naskahnya.',
    'projSettings.deleteTitle': 'Hapus Proyek',
    'projSettings.deleteDesc': 'Hapus proyek ini beserta seluruh karakter, bab, dan riwayat aktivitasnya secara permanen. Tindakan ini tidak dapat dibatalkan.',
    'projSettings.deleteModalTitle': 'Hapus Proyek Cerita Secara Permanen?',
    'projSettings.deleteModalConfirm': 'Ya, Hapus Proyek',

    // Modal Proyek Baru
    'newProj.title': 'Buat Proyek Cerita Baru',
    'newProj.subtitle': 'Pilih templat struktur untuk menyiapkan komponen pelacakan cerita Anda.',
    'newProj.templateLabel': 'Templat Cerita',
    'newProj.tmplNovelDesc': 'Naskah buku penuh dengan pembagian bab, alur, dan dunia cerita mendalam',
    'newProj.tmplShortDesc': 'Cerita ringkas dengan satu alur utama dan batas kata yang padat',
    'newProj.tmplFanficDesc': 'Alur cerita episodik, tag karakter, dan pengembangan dunia alternatif',
    'newProj.tmplScriptDesc': 'Lembar adegan terstruktur dengan format tiga babak',
    'newProj.tmplPoetryDesc': 'Kumpulan puisi bertema, bait, motif, dan pengurutan karya',
    'newProj.tmplCustomDesc': 'Komponen, target kata, dan struktur yang dapat diatur bebas',
    'newProj.projectTitle': 'Judul Proyek',
    'newProj.titlePlaceholder': 'cth. Tujuh Pembalasan, Taman Tulang, Kota Kaca',
    'newProj.subtitleOptional': 'Subjudul atau Slogan (Opsional)',
    'newProj.subtitlePlaceholder': 'cth. Sumpah yang terucap di antara abu dan darah',
    'newProj.premiseLabel': 'Premis / Ringkasan Singkat',
    'newProj.premisePlaceholder': 'Apa daya tarik utama, konflik tokoh protagonis, dan ketegangan inti cerita Anda?',
    'newProj.genrePlaceholder': 'cth. Fantasi Sejarah, Thriller, Fiksi Ilmiah',
    'newProj.initialStatus': 'Status Awal',
    'newProj.coverOptional': 'Gambar Sampul Proyek (Opsional)',
    'newProj.coverHint': 'Unggah gambar sampul buku (512×800 px · JPG, PNG, atau WEBP maks. 10 MB) dengan fitur pemotongan interaktif.',
    'newProj.targetDate': 'Target Tanggal Selesai',
    'newProj.tagsPlaceholder': 'Fantasi Gelap, Pembalasan, Sudut Pandang Ganda',
    'newProj.submitError': 'Gagal menyimpan proyek. Data yang Anda isi belum hilang.',
    'newProj.createCta': 'Buat Proyek',

    // Modal Input Otomatis
    'autoInput.title': 'Input Menulis Otomatis',
    'autoInput.subtitle': 'Catat progres bab, jumlah kata, karakter, atau revisi menggunakan kalimat biasa tanpa mengisi formulir secara manual.',
    'autoInput.tryExample': 'Coba contoh kalimat berikut:',
    'autoInput.questionLabel': 'Apa yang Anda tulis atau perbarui hari ini?',
    'autoInput.placeholder': 'cth. Saya menyelesaikan Bab 8 dari Seven Vengeances dan menulis sekitar 1.250 kata.',
    'autoInput.successTitle': 'Progres berhasil diperbarui!',
    'autoInput.successDesc': 'Perubahan telah diterapkan dan dicatat ke dalam linimasa aktivitas.',
    'autoInput.detectedTitle': 'Cerita & Aktivitas Terdeteksi',
    'autoInput.confidence': 'Tingkat keyakinan:',
    'autoInput.lowConfidenceTitle': 'Kecocokan kurang meyakinkan',
    'autoInput.targetProject': 'Proyek Tujuan',
    'autoInput.actionType': 'Jenis Aksi',
    'autoInput.changesToApply': 'Perubahan yang akan diterapkan:',
    'autoInput.noChangesDetected': 'Belum ada perubahan terstruktur yang terdeteksi.',
    'autoInput.applyChanges': 'Terapkan Perubahan',

    // Modal Pencarian Global
    'search.placeholder': 'Cari proyek, karakter, bab, catatan, atau aktivitas...',
    'search.emptyPrompt': 'Ketik kata kunci untuk mencari di seluruh ruang kerja Anda...',
    'search.trySearching': 'Coba cari:',
    'search.noResults': 'Tidak ada hasil untuk',
    'search.pressEscPrefix': 'Tekan',
    'search.pressEscSuffix': 'untuk menutup pencarian',

    // Tampilan Progres & Aktivitas
    'activity.bestStreak': 'Rekor terbaik:',
    'activity.totalWordsPenned': 'Total Kata Tertulis',
    'activity.sessionsPrefix': 'Dalam',
    'activity.sessionsSuffix': 'sesi menulis',
    'activity.dailyAvg': 'Rata-rata Harian',
    'activity.wPerDay': 'kata/hari',
    'activity.healthyRhythm': 'Dari hari aktif menulis',
    'activity.noWritingYet': 'Mulai menulis untuk menghitung rata-rata',
    'activity.activeManuscripts': 'Naskah Aktif',
    'activity.inProgressRevising': 'Dalam penulisan & revisi',
    'activity.velocityTitle': 'Kecepatan Menulis (7 Hari Terakhir)',
    'activity.velocityDesc': 'Jumlah kata harian yang ditambahkan ke dalam bab cerita Anda.',
    'activity.wordsTotal': 'total kata',
    'activity.filterAll': 'Semua Aktivitas',
    'activity.filterChapter': 'Bab',
    'activity.filterCharacter': 'Karakter',
    'activity.filterWords': 'Jumlah Kata',
    'activity.overall': 'keseluruhan',
    'activity.revertTooltip': 'Batalkan perubahan ini',
    'activity.noActivityMatch': 'Tidak ada aktivitas yang sesuai dengan filter yang dipilih.',

    // Unggah Gambar
    'upload.tooLarge': 'Ukuran gambar terlalu besar. Silakan pilih gambar di bawah 10 MB.',
    'upload.unsupported': 'Format gambar tidak didukung. Silakan unggah JPG, PNG, atau WEBP.',
    'upload.failed': 'Unggahan gagal.',
    'upload.removed': 'Gambar dihapus',
    'upload.customImage': 'Gambar Kustom',
    'upload.readyDesc': 'Tersimpan secara permanen. Ditampilkan pada kartu proyek dan hasil ekspor.',
    'upload.altLabel': 'Deskripsi Alternatif Gambar (Aksesibilitas)',
    'upload.altPlaceholder': 'Deskripsikan gambar ilustrasi ini...',
    'upload.cta': 'Unggah gambar',
    'upload.coverHint': 'Disarankan 512×800 px · JPG, PNG, atau WEBP · Maks. 10 MB',
    'upload.generalHint': 'JPG, PNG, atau WEBP · Maks. 10 MB',
    'upload.dragDrop': 'Tarik dan lepaskan gambar atau klik untuk memilih berkas',

    // Pengaturan Global
    'settings.title': 'Preferensi Aplikasi & Penulis',
    'settings.subtitle': 'Atur nama pena, bahasa, keamanan & manajemen risiko sesi, serta cadangan berkas JSON lokal.',
    'settings.accountTitle': 'Akun Google & Penyimpanan Cloudflare D1',
    'settings.signOut': 'Keluar',
    'security.title': 'Keamanan & Manajemen Risiko Login',
    'security.subtitle': 'Pantau sinyal risiko login, aktifkan kunci otomatis saat diam, kelola sesi aktif, dan tinjau log keamanan akun Anda.',
    'security.riskLow': 'Risiko Rendah',
    'security.riskMedium': 'Risiko Menengah',
    'security.riskHigh': 'Risiko Tinggi',
    'security.verifiedEmail': 'Email Google Terverifikasi',
    'security.unverifiedEmail': 'Email Belum Terverifikasi',
    'security.idleTimeoutLabel': 'Kunci Otomatis Saat Tidak Aktif',
    'security.idleOff': 'Nonaktif',
    'security.idle15': '15 menit',
    'security.idle30': '30 menit (Disarankan)',
    'security.idle60': '60 menit',
    'security.activeSessions': 'Sesi Aktif',
    'security.currentSession': 'Perangkat saat ini',
    'security.revoke': 'Cabut',
    'security.revokeOthers': 'Keluarkan Perangkat Lain',
    'security.revokeOthersTitle': 'Keluarkan Semua Perangkat Lain?',
    'security.revokeOthersMessage': 'Tindakan ini akan langsung mencabut semua sesi easywrite aktif lainnya di browser atau perangkat lain. Sesi saat ini tetap masuk.',
    'security.auditLogTitle': 'Aktivitas Keamanan Terbaru',
    'security.noAuditLogs': 'Belum ada aktivitas keamanan yang tercatat.',
    'security.alertTitle': 'Sinyal Login Tidak Biasa Terdeteksi',
    'security.reviewSessions': 'Tinjau Keamanan',
    'security.dismiss': 'Tutup',
    'settings.profileTitle': 'Profil Penulis & Target',
    'settings.authorName': 'Nama Penulis',
    'settings.penName': 'Nama Pena / Nama Publik',
    'settings.dailyGoal': 'Target Menulis Harian Global (Kata)',
    'settings.saveProfile': 'Simpan Profil',
    'settings.languageTitle': 'Bahasa / Language',
    'settings.languageDesc': 'Pilih bahasa antarmuka yang Anda inginkan. Perubahan akan langsung diterapkan di seluruh ruang kerja.',
    'settings.appearanceTitle': 'Tampilan & Tema',
    'settings.appearanceDesc': 'Mode gelap menggunakan warna latar yang ramah di mata untuk sesi menulis yang panjang.',
    'settings.lightTheme': 'Tema Terang',
    'settings.darkTheme': 'Tema Gelap',
    'settings.systemTheme': 'Ikuti Sistem',
    'settings.switchTheme': 'Ganti Mode Terang / Gelap',
    'settings.widgetsTitle': 'Tampilan Widget Dasbor',
    'settings.widgetsDesc': 'Tampilkan atau sembunyikan bagian dasbor sesuai kebutuhan fokus menulis Anda.',
    'settings.widgetStats': 'Bilah Statistik Menulis Keseluruhan',
    'settings.widgetCompleteness': 'Kartu Kelengkapan Proyek',
    'settings.widgetRecentProjects': 'Daftar Proyek Terbaru',
    'settings.widgetRecentActivity': 'Linimasa Aktivitas Terbaru',
    'settings.widgetContinueWriting': 'Rekomendasi Lanjut Menulis',
    'settings.shortcutsTitle': 'Pintasan Papan Ketik',
    'settings.shortcutNewProject': 'Modal Proyek Baru',
    'settings.shortcutAutoInput': 'Input Otomatis',
    'settings.shortcutSearch': 'Pencarian ruang kerja',
    'settings.shortcutDashboard': 'Buka Dasbor',
    'settings.shortcutEsc': 'Tutup modal yang aktif',
    'settings.backupTitle': 'Cadangan Data & Privasi',
    'settings.backupDesc': 'Naskah Anda disimpan di Cloudflare D1 dan tetap sepenuhnya pribadi untuk akun Anda. Simpan salinan offline kapan saja melalui ekspor dan pemulihan berkas JSON lokal.',
    'settings.exportJson': 'Ekspor Cadangan JSON',
    'settings.restoreJson': 'Pulihkan dari Berkas JSON',
    'settings.backupExported': 'Cadangan ruang kerja JSON berhasil diekspor',
    'settings.backupRestored': 'Cadangan JSON berhasil dipulihkan ke ruang kerja Cloudflare D1 Anda!',
    'settings.backupInvalid': 'Struktur berkas cadangan tidak valid',
    'settings.resetData': 'Reset Data Tersimpan',
    'settings.resettingData': 'Mereset...',
    'settings.resetConfirmTitle': 'Reset Seluruh Data Tersimpan?',
    'settings.resetConfirmMessage': 'Tindakan ini akan menghapus permanen seluruh proyek, bab, riwayat versi, dan aktivitas dari ruang kerja Cloudflare D1 Anda. Tindakan ini tidak dapat dibatalkan.',
    'settings.resetConfirmCta': 'Ya, Reset Semua',
    'settings.assistTitle': 'Bantuan Menulis & Pemeriksaan Ejaan',
    'settings.assistDesc': 'Atur huruf kapital otomatis dan pemeriksa tulisan dwibahasa lokal (Bahasa Indonesia & Inggris). Saran perbaikan tidak pernah mengubah teks tanpa persetujuan Anda.',
    'settings.autoCapToggle': 'Huruf kapital otomatis di awal kalimat & paragraf',
    'settings.autoCapToggleDesc': 'Mengikuti EYD V untuk Bahasa Indonesia dan aturan kalimat standar untuk Bahasa Inggris (hanya awal kalimat, paragraf, dan petikan langsung—bukan setiap kata; melewati singkatan seperti Dr., dr., dkk., dan angka desimal).',
    'settings.proofreadToggle': 'Aktifkan pemeriksa ejaan & tata bahasa dwibahasa',
    'settings.proofreadToggleDesc': 'Memeriksa kata baku KBBI/EYD V & Bahasa Inggris, kapitalisasi, spasi ganda, dan pengulangan kata secara lokal tanpa AI eksternal.',
    'settings.proofLangLabel': 'Bahasa Penulisan & Pemeriksaan Ejaan',
    'settings.dictionaryLabel': 'Daftar Kata Diabaikan / Kamus Kustom',
    'settings.dictionaryEmpty': 'Belum ada kata yang ditambahkan. Anda dapat menyimpan istilah fiksi atau nama khusus langsung dari panel saran bab.',
    'backup.modalTitle': 'Validasi & Pulihkan Cadangan Ruang Kerja',
    'backup.validationFailed': 'Validasi Cadangan Gagal',
    'backup.validBadge': 'Berkas Cadangan EasyWrite Valid',
    'backup.modeTitle': 'Pilih Mode Pemulihan',
    'backup.modeMergeTitle': 'Gabung Aman ke Ruang Kerja Saat Ini',
    'backup.modeMergeDesc': 'Menjaga cerita Anda yang sudah ada dan menggabungkan proyek, bab, cuplikan versi, serta metadata media dari cadangan.',
    'backup.conflictTitle': 'Jika proyek sudah ada di ruang kerja:',
    'backup.conflictKeepBoth': 'Simpan keduanya (salin proyek cadangan dengan aman — Disarankan)',
    'backup.conflictSkip': 'Lewati proyek yang sudah ada (impor proyek baru saja)',
    'backup.conflictOverwrite': 'Timpa proyek yang cocok dengan versi cadangan',
    'backup.modeReplaceTitle': 'Ganti Seluruh Ruang Kerja',
    'backup.modeReplaceDesc': 'Menghapus proyek, bab, dan cuplikan saat ini lalu menggantinya penuh dengan isi berkas cadangan.',
    'backup.includeSettings': 'Pulihkan juga preferensi penulis & editor dari cadangan',
    'backup.overwriteWarningTitle': 'Konfirmasi Diperlukan Sebelum Menimpa Data',
    'backup.overwriteWarningReplace': 'Mengganti ruang kerja akan menimpa seluruh proyek, bab, dan riwayat di Cloudflare D1 dengan isi berkas ini.',
    'backup.overwriteWarningMerge': 'Proyek yang cocok di ruang kerja Anda akan ditimpa dengan isi dari berkas cadangan.',
    'backup.confirmOverwriteCheck': 'Saya memahami dan menyetujui penimpaan data ruang kerja yang ada.',
    'backup.restoreBtn': 'Konfirmasi & Pulihkan Cadangan',
    'backup.restoringBtn': 'Memulihkan Cadangan...',

    // Modal Ekspor / Cetak
    'export.title': 'Cetak & Ekspor Naskah',
    'export.subtitle': 'Atur halaman sampul, tata letak & tipografi, lalu ekspor sebagai PDF, buku digital EPUB, atau JSON.',
    'export.printPdf': 'Cetak / Simpan PDF',
    'export.savePdf': 'Simpan sebagai PDF',
    'export.generatingPdf': 'Menyiapkan PDF...',
    'export.pdfSaved': 'Berkas PDF berhasil diunduh',
    'export.pdfFailed': 'Gagal membuat berkas PDF. Silakan coba lagi.',
    'export.saveEpub': 'Simpan sebagai EPUB',
    'export.generatingEpub': 'Menyiapkan EPUB...',
    'export.epubSaved': 'Buku digital EPUB berhasil diunduh',
    'export.epubFailed': 'Gagal membuat berkas EPUB. Silakan coba lagi.',
    'export.customizeMenu': 'Sesuaikan Tata Letak',
    'export.customizeTitle': 'Kustomisasi Tata Letak Cetak, PDF & EPUB',
    'export.customizeReset': 'Reset Default',
    'export.customizeGroupPage': 'Halaman & Sampul',
    'export.customizeGroupType': 'Tipografi & Ukuran Baris',
    'export.pageSize': 'Ukuran Halaman',
    'export.pageSizeA4': 'A4 (210 × 297 mm)',
    'export.pageSizeLetter': 'US Letter (8,5 × 11 in)',
    'export.pageSizeTrade': 'Buku Novel (6 × 9 in)',
    'export.pageSizeDigest': 'Buku Saku (5 × 8 in)',
    'export.margins': 'Margin Halaman',
    'export.marginNarrow': 'Sempit',
    'export.marginStandard': 'Standar',
    'export.marginWide': 'Lebar',
    'export.coverSize': 'Ukuran Gambar Sampul',
    'export.coverSizeFull': 'Penuh 1 Halaman',
    'export.coverSizeLarge': 'Besar (82%)',
    'export.coverSizeMedium': 'Sedang (62%)',
    'export.coverSizeCompact': 'Ringkas (44%)',
    'export.coverFit': 'Penyesuaian Sampul',
    'export.coverFitCrop': 'Penuhi / Potong',
    'export.coverFitContain': 'Tampilkan Utuh',
    'export.fontFamily': 'Jenis Huruf',
    'export.chapterDefault': 'Default Bab',
    'export.fontSize': 'Ukuran Huruf',
    'export.lineSize': 'Spasi Baris (Line Size)',
    'export.paragraphSpacing': 'Jarak Paragraf',
    'export.textAlign': 'Perataan Teks',
    'export.firstLineIndent': 'Indentasi Baris Pertama',
    'export.indentNone': 'Tanpa Indent (0 mm)',
    'export.indentSmall': 'Kecil (3,5 mm)',
    'export.indentBook': 'Buku (6,3 mm)',
    'export.showPageNumbers': 'Tampilkan nomor halaman (PDF)',
    'export.chapterPageBreaks': 'Mulai setiap bab di halaman baru',
    'export.print': 'Cetak',
    'export.printFallbackHint': 'Jika browser memblokir jendela cetak, gunakan tombol Simpan sebagai PDF untuk mengunduh berkas siap cetak.',
    'export.noStoryAvailable': 'Buat proyek cerita terlebih dahulu untuk mengekspor atau mencetak naskah Anda.',
    'export.downloadStoryJson': 'Unduh JSON Cerita',
    'export.targetStory': 'Pilih Cerita:',
    'export.backupJson': 'Cadangan JSON Ruang Kerja',
    'export.restoreJson': 'Pulihkan JSON',
    'export.chapterContentMode': 'Konten Ekspor Bab:',
    'export.modeFull': 'Informasi Bab Lengkap',
    'export.modeFullDesc': 'Ringkasan, jumlah kata, status, adegan, catatan, dan draf',
    'export.modeDraftOnly': 'Hanya Draf',
    'export.modeDraftOnlyDesc': 'Tata letak buku yang bersih, hanya menampilkan judul bab dan teks draf',
    'export.includeCoverPage': 'Gunakan Gambar Sampul sebagai Halaman Sampul Cetak (Halaman 1)',
    'export.includeImages': 'Sertakan Ilustrasi Karakter',
    'export.sections': 'Bagian:',
    'export.secOverview': 'Ringkasan',
    'export.secChapters': 'Bab',
    'export.secCharacters': 'Karakter',
    'export.secWorldbuilding': 'Dunia Cerita',
    'export.secNotes': 'Catatan',
    'export.coverPageBadge': 'Halaman Sampul Penuh (Halaman 1)',
    'export.titlePageBadge': 'Judul & Informasi Cerita (Halaman 2)',
    'export.writtenBy': 'Ditulis oleh',
    'export.chapter': 'Bab',
    'export.noDraftYet': 'Belum ada teks draf yang ditulis untuk bab ini.',
    'export.author': 'Penulis',
    'export.generated': 'Dicetak pada',
    'export.words': 'kata',
    'export.completeness': 'Kelengkapan',
    'export.weightShort': 'bobot:',
    'export.tiesLabel': 'Hubungan:',
    'export.storyPremiseTitle': '1. Premis Cerita & Rincian Struktur',
    'export.chaptersTitle': '2. Bab & Draf Naskah',
    'export.charactersTitle': '3. Daftar Karakter',
    'export.worldbuildingTitle': '4. Ensiklopedia Dunia Cerita',
    'export.notesTitle': '5. Catatan Penulis',
    'export.pressEsc': 'Tekan',
    'export.toReturn': 'untuk kembali ke ruang kerja',
    'export.summaryLabel': 'Ringkasan:',
    'export.notesLabel': 'Catatan:',
    'export.scenesLabel': 'Rincian Adegan:',
    'export.footerCredit': 'Disusun dengan easywrite — Ruang Kerja Menulis Fiksi',
    'export.storyJsonDownloaded': 'Berkas JSON cerita berhasil diunduh',
    'export.backupDownloaded': 'Cadangan JSON ruang kerja berhasil diunduh',
  },
} as const;

export type TranslationKey = keyof typeof translations.en;

export function translate(lang: AppLanguage, key: TranslationKey): string {
  return translations[lang]?.[key] ?? translations.en[key] ?? key;
}

export function getLocaleForLanguage(lang: AppLanguage): 'id-ID' | 'en-US' {
  return lang === 'id' ? 'id-ID' : 'en-US';
}

const STATUS_LABELS_ID: Record<string, string> = {
  Idea: 'Ide',
  Planning: 'Perencanaan',
  Planned: 'Direncanakan',
  Outlined: 'Kerangka Selesai',
  Drafting: 'Penulisan Draf',
  'Draft complete': 'Draf Selesai',
  Revising: 'Revisi',
  Completed: 'Selesai',
  Complete: 'Selesai',
  Final: 'Final',
  'On Hold': 'Ditunda',
  'Not Started': 'Belum Dimulai',
  'In Progress': 'Sedang Berjalan',
};

const CANONICAL_STATUS_LOOKUP: Record<string, string> = Object.entries(STATUS_LABELS_ID).reduce(
  (acc, [en, id]) => {
    acc[en.toLowerCase()] = en;
    if (!acc[id.toLowerCase()]) {
      acc[id.toLowerCase()] = en;
    }
    return acc;
  },
  {} as Record<string, string>
);

export function normalizeStatusToCanonical(status: string): string {
  const trimmed = status.trim();
  return CANONICAL_STATUS_LOOKUP[trimmed.toLowerCase()] || trimmed;
}

export function translateStatus(lang: AppLanguage, status: string): string {
  const canonical = normalizeStatusToCanonical(status);
  if (lang !== 'id') return canonical;
  return STATUS_LABELS_ID[canonical] || canonical;
}

const PLOT_ACT_LABELS_ID: Record<string, string> = {
  'Act I — Setup': 'Babak I — Pengenalan',
  'Act II — Confrontation': 'Babak II — Konfrontasi',
  Midpoint: 'Titik Tengah',
  'Act III — Climax': 'Babak III — Klimaks',
  Resolution: 'Penyelesaian',
  Subplot: 'Subalur',
};

export function translatePlotAct(lang: AppLanguage, act: string): string {
  if (lang !== 'id') return act;
  return PLOT_ACT_LABELS_ID[act] || act;
}

const PLOT_STATUS_LABELS_ID: Record<string, string> = {
  Idea: 'Ide',
  Planned: 'Direncanakan',
  Linked: 'Terhubung',
  Drafted: 'Sudah Ditulis',
  Complete: 'Selesai',
};

export function translatePlotStatus(lang: AppLanguage, status: string): string {
  if (lang !== 'id') return status;
  return PLOT_STATUS_LABELS_ID[status] || status;
}

const ROLE_LABELS_ID: Record<string, string> = {
  Protagonist: 'Protagonis',
  Antagonist: 'Antagonis',
  Supporting: 'Pendukung',
  Minor: 'Figuran',
  Mentor: 'Mentor',
};

const CANONICAL_ROLE_LOOKUP: Record<string, string> = Object.entries(ROLE_LABELS_ID).reduce(
  (acc, [en, id]) => {
    acc[en.toLowerCase()] = en;
    if (!acc[id.toLowerCase()]) {
      acc[id.toLowerCase()] = en;
    }
    return acc;
  },
  {} as Record<string, string>
);

export function normalizeRoleToCanonical(role: string): string {
  const trimmed = role.trim();
  return CANONICAL_ROLE_LOOKUP[trimmed.toLowerCase()] || trimmed;
}

export function translateRole(lang: AppLanguage, role: string): string {
  const canonical = normalizeRoleToCanonical(role);
  if (lang !== 'id') return canonical;
  return ROLE_LABELS_ID[canonical] || canonical;
}

const WORLD_CATEGORY_LABELS_ID: Record<string, string> = {
  Location: 'Lokasi',
  Lore: 'Sejarah & Mitos',
  'Magic/Tech': 'Sihir / Teknologi',
  Culture: 'Budaya',
  Factions: 'Faksi & Kelompok',
  Timeline: 'Linimasa',
  General: 'Umum',
};

export function translateWorldCategory(lang: AppLanguage, category: string): string {
  if (lang !== 'id') return category;
  return WORLD_CATEGORY_LABELS_ID[category] || category;
}

const TEMPLATE_LABELS_ID: Record<string, string> = {
  Novel: 'Novel',
  'Short Story': 'Cerpen',
  Fanfiction: 'Fanfiksi',
  Script: 'Naskah / Skenario',
  Poetry: 'Kumpulan Puisi',
  Custom: 'Proyek Kustom',
};

const CANONICAL_TEMPLATE_LOOKUP: Record<string, string> = Object.entries(TEMPLATE_LABELS_ID).reduce(
  (acc, [en, id]) => {
    acc[en.toLowerCase()] = en;
    if (!acc[id.toLowerCase()]) {
      acc[id.toLowerCase()] = en;
    }
    return acc;
  },
  {} as Record<string, string>
);

export function normalizeTemplateToCanonical(template: string): string {
  const trimmed = template.trim();
  return CANONICAL_TEMPLATE_LOOKUP[trimmed.toLowerCase()] || trimmed;
}

export function translateTemplate(lang: AppLanguage, template: string): string {
  const canonical = normalizeTemplateToCanonical(template);
  if (lang !== 'id') return canonical;
  return TEMPLATE_LABELS_ID[canonical] || canonical;
}

const COMPONENT_NAME_BY_KEY_ID: Record<string, string> = {
  concept: 'Konsep & Premis',
  synopsis: 'Sinopsis',
  worldbuilding: 'Dunia Cerita & Latar',
  characters: 'Lembar & Alur Karakter',
  outline: 'Plot & Kerangka Adegan',
  plot: 'Plot & Rincian Alur',
  draft: 'Draf Naskah',
  revision: 'Revisi & Penyuntingan',
  finalization: 'Finalisasi & Penyempurnaan',
};

export function translateComponentName(
  lang: AppLanguage,
  key: string,
  fallbackName: string
): string {
  if (lang !== 'id') return fallbackName;
  return COMPONENT_NAME_BY_KEY_ID[key] || fallbackName;
}

const ACTION_TYPE_LABELS_ID: Record<string, string> = {
  general_note: 'Catatan Umum',
  character_create: 'Buat / Perbarui Karakter',
  chapter_completion: 'Penyelesaian Bab',
  revision: 'Revisi Bab',
  word_count: 'Tambah Jumlah Kata',
  status_change: 'Perubahan Status Proyek',
  update_chapter: 'Perbarui Bab',
  add_chapter: 'Tambah Bab',
  add_words: 'Tambah Jumlah Kata',
  update_status: 'Ubah Status Proyek',
  add_character: 'Tambah Karakter',
  update_character: 'Perbarui Karakter',
  add_note: 'Tambah Catatan',
  log_progress: 'Catat Progres',
};

export function translateActionType(lang: AppLanguage, actionType: string): string {
  if (lang !== 'id') return actionType.replace(/_/g, ' ');
  return ACTION_TYPE_LABELS_ID[actionType] || actionType.replace(/_/g, ' ');
}

const RELATIONSHIP_TYPE_LABELS_ID: Record<string, string> = {
  ally: 'Sekutu',
  allies: 'Sekutu',
  friend: 'Sahabat',
  rival: 'Rival',
  enemy: 'Musuh',
  nemesis: 'Musuh Bebuyutan',
  family: 'Keluarga',
  sibling: 'Saudara',
  parent: 'Orang Tua',
  child: 'Anak',
  romantic: 'Romantis',
  lover: 'Kekasih',
  'love interest': 'Pujaan Hati',
  spouse: 'Pasangan',
  mentor: 'Mentor',
  protege: 'Murid',
  student: 'Murid',
  betrayal: 'Pengkhianatan',
  traitor: 'Pengkhianat',
  secret: 'Rahasia',
};

export function translateRelationshipType(lang: AppLanguage, relType: string): string {
  if (lang !== 'id') return relType;
  const key = relType.trim().toLowerCase();
  return RELATIONSHIP_TYPE_LABELS_ID[key] || relType;
}

function localizeDefaultChapterTitle(lang: AppLanguage, rawTitle: string): string {
  const trimmed = rawTitle.trim();
  const match = trimmed.match(/^(?:Chapter|Bab)\s+(\d+)$/i);
  if (match) {
    return lang === 'id' ? `Bab ${match[1]}` : `Chapter ${match[1]}`;
  }
  return trimmed;
}

function localizeDefaultCharacterName(lang: AppLanguage, rawName: string): string {
  const trimmed = rawName.trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'new character' || lower === 'karakter baru') {
    return lang === 'id' ? 'Karakter Baru' : 'New Character';
  }
  if (lower === 'unnamed character' || lower === 'karakter tanpa nama') {
    return lang === 'id' ? 'Karakter Tanpa Nama' : 'Unnamed Character';
  }
  return trimmed;
}

function parseLocalizedInteger(raw: string): number | null {
  const digits = raw.replace(/[.,\s]/g, '');
  if (!/^\d+$/.test(digits)) return null;
  const parsed = parseInt(digits, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Dynamically localizes any persisted activity action string (whether originally
 * recorded in English or Bahasa Indonesia) into the currently active UI language.
 */
export function localizeActivityAction(lang: AppLanguage, rawAction: string): string {
  const text = (rawAction || '').trim();
  if (!text) return '';

  const isId = lang === 'id';
  const locale = getLocaleForLanguage(lang);

  // 1. Created Chapter N from plot beat "<title>"
  let m = text.match(
    /^(?:Created Chapter|Membuat Bab)\s+(\d+)\s+(?:from plot beat|dari poin plot)\s+"(.+)"$/i
  );
  if (m) {
    return isId
      ? `Membuat Bab ${m[1]} dari poin plot "${m[2]}"`
      : `Created Chapter ${m[1]} from plot beat "${m[2]}"`;
  }

  // 2. Created new project "<title>"
  m = text.match(/^(?:Created new project|Membuat proyek baru)\s+"(.+)"$/i);
  if (m) {
    return isId ? `Membuat proyek baru "${m[1]}"` : `Created new project "${m[1]}"`;
  }

  // 3. Duplicated project "<title>"
  m = text.match(/^(?:Duplicated project|Menduplikasi proyek)\s+"(.+)"$/i);
  if (m) {
    return isId ? `Menduplikasi proyek "${m[1]}"` : `Duplicated project "${m[1]}"`;
  }

  // 4. Added plot beat "<title>"
  m = text.match(/^(?:Added plot beat|Menambahkan poin plot)\s+"(.+)"$/i);
  if (m) {
    return isId ? `Menambahkan poin plot "${m[1]}"` : `Added plot beat "${m[1]}"`;
  }

  // 5. Added Chapter N[: Title]
  m = text.match(/^(?:Added Chapter|Menambahkan Bab)\s*(\d*)(?::\s*(.*))?$/i);
  if (m && (m[1] || (m[2] && m[2].trim()))) {
    const numPart = m[1] ? ` ${m[1]}` : '';
    const titlePart = m[2]?.trim() ? `: ${localizeDefaultChapterTitle(lang, m[2])}` : '';
    return isId ? `Menambahkan Bab${numPart}${titlePart}` : `Added Chapter${numPart}${titlePart}`;
  }

  // 6. Completed Chapter N[: Title]
  m = text.match(/^(?:Completed Chapter|Menyelesaikan Bab)\s*(\d*)(?::\s*(.*))?$/i);
  if (m && (m[1] || (m[2] && m[2].trim()))) {
    const numPart = m[1] ? ` ${m[1]}` : '';
    const titlePart = m[2]?.trim() ? `: ${localizeDefaultChapterTitle(lang, m[2])}` : '';
    return isId
      ? `Menyelesaikan Bab${numPart}${titlePart}`
      : `Completed Chapter${numPart}${titlePart}`;
  }

  // 7. Chapter N completed / Bab N selesai
  m = text.match(/^(?:Chapter\s+(\d+)\s+completed|Bab\s+(\d+)\s+selesai)$/i);
  if (m) {
    const num = m[1] || m[2];
    return isId ? `Bab ${num} selesai` : `Chapter ${num} completed`;
  }

  // 8. Drafted Chapter N[: Title] / Menulis draf Bab N[: Title]
  m = text.match(/^(?:Drafted Chapter|Menulis draf Bab)\s*(\d*)(?::\s*(.*))?$/i);
  if (m && (m[1] || (m[2] && m[2].trim()))) {
    const numPart = m[1] ? ` ${m[1]}` : '';
    const titlePart = m[2]?.trim() ? `: ${localizeDefaultChapterTitle(lang, m[2])}` : '';
    return isId
      ? `Menulis draf Bab${numPart}${titlePart}`
      : `Drafted Chapter${numPart}${titlePart}`;
  }

  // 9. Revised Chapter N[: Title] / Merevisi Bab N[: Title]
  m = text.match(/^(?:Revised Chapter|Merevisi Bab)\s+(\d+)(?::\s*(.*))?$/i);
  if (m) {
    const titlePart = m[2]?.trim() ? `: ${localizeDefaultChapterTitle(lang, m[2])}` : '';
    return isId ? `Merevisi Bab ${m[1]}${titlePart}` : `Revised Chapter ${m[1]}${titlePart}`;
  }

  // 10. Progress on Chapter N / Progres pada Bab N
  m = text.match(/^(?:Progress on Chapter|Progres pada Bab)\s+(\d+)$/i);
  if (m) {
    return isId ? `Progres pada Bab ${m[1]}` : `Progress on Chapter ${m[1]}`;
  }

  // 11. Updated Chapter N[: Title] / Memperbarui Bab N[: Title]
  m = text.match(/^(?:Updated Chapter|Memperbarui Bab)\s+(\d+)(?::\s*(.*))?$/i);
  if (m) {
    const titlePart = m[2]?.trim() ? `: ${localizeDefaultChapterTitle(lang, m[2])}` : '';
    return isId ? `Memperbarui Bab ${m[1]}${titlePart}` : `Updated Chapter ${m[1]}${titlePart}`;
  }

  // 11b. Saved Chapter N[: Title] / Menyimpan Bab N[: Title]
  m = text.match(/^(?:Saved Chapter|Menyimpan Bab)\s+(\d+)(?::\s*(.*))?$/i);
  if (m) {
    const titlePart = m[2]?.trim() ? `: ${localizeDefaultChapterTitle(lang, m[2])}` : '';
    return isId ? `Menyimpan Bab ${m[1]}${titlePart}` : `Saved Chapter ${m[1]}${titlePart}`;
  }

  // 12. Added character Name (Role) / Menambahkan karakter Name (Role)
  m = text.match(/^(?:Added character|Menambahkan karakter)\s+(.+?)\s*\(([^)]+)\)$/i);
  if (m) {
    const name = localizeDefaultCharacterName(lang, m[1]);
    const role = translateRole(lang, m[2]);
    return isId
      ? `Menambahkan karakter ${name} (${role})`
      : `Added character ${name} (${role})`;
  }

  // 13. Added character Name (without role)
  m = text.match(/^(?:Added character|Menambahkan karakter)\s+(.+)$/i);
  if (m) {
    const name = localizeDefaultCharacterName(lang, m[1]);
    return isId ? `Menambahkan karakter ${name}` : `Added character ${name}`;
  }

  // 14. Updated character Name / Memperbarui karakter Name
  m = text.match(/^(?:Updated character|Memperbarui karakter)\s+(.+)$/i);
  if (m) {
    const name = localizeDefaultCharacterName(lang, m[1]);
    return isId ? `Memperbarui karakter ${name}` : `Updated character ${name}`;
  }

  // 15. Changed status to <status> / Mengubah status menjadi <status>
  m = text.match(/^(?:Changed status to|Mengubah status menjadi)\s+(.+)$/i);
  if (m) {
    const displayStatus = translateStatus(lang, m[1]);
    return isId
      ? `Mengubah status menjadi ${displayStatus}`
      : `Changed status to ${displayStatus}`;
  }

  // 16. Added N words / Menambahkan N kata
  m = text.match(/^(?:Added|Menambahkan)\s+([0-9.,\s]+)\s+(?:words?|kata)$/i);
  if (m) {
    const count = parseLocalizedInteger(m[1]);
    if (count !== null) {
      return isId
        ? `Menambahkan ${count.toLocaleString(locale)} kata`
        : `Added ${count.toLocaleString(locale)} ${count === 1 ? 'word' : 'words'}`;
    }
  }

  // 17. Recorded writing update / Mencatat pembaruan menulis
  if (/^(?:Recorded writing update|Mencatat pembaruan menulis)$/i.test(text)) {
    return isId ? 'Mencatat pembaruan menulis' : 'Recorded writing update';
  }

  // 18. Updated project / Memperbarui proyek
  if (/^(?:Updated project|Memperbarui proyek)$/i.test(text)) {
    return isId ? 'Memperbarui proyek' : 'Updated project';
  }

  return text;
}

function localizeActivityDetailSegment(lang: AppLanguage, rawSegment: string): string {
  const seg = rawSegment.trim();
  if (!seg) return '';

  const isId = lang === 'id';
  const locale = getLocaleForLanguage(lang);

  // 1. Project started with template <template>
  let m = seg.match(/^(?:Project started with template|Proyek dimulai dengan templat)\s+(.+)$/i);
  if (m) {
    const displayTemplate = translateTemplate(lang, m[1]);
    return isId
      ? `Proyek dimulai dengan templat ${displayTemplate}`
      : `Project started with template ${displayTemplate}`;
  }

  // 2. Character profile updated: Name (Role)
  m = seg.match(
    /^(?:Character profile updated|Profil karakter diperbarui):\s*(.+?)\s*\(([^)]+)\)$/i
  );
  if (m) {
    const name = localizeDefaultCharacterName(lang, m[1]);
    const role = translateRole(lang, m[2]);
    return isId
      ? `Profil karakter diperbarui: ${name} (${role})`
      : `Character profile updated: ${name} (${role})`;
  }

  // 3. Chapter N marked as completed
  m = seg.match(
    /^(?:Chapter\s+(\d+)\s+marked as completed|Bab\s+(\d+)\s+ditandai sebagai draf selesai)$/i
  );
  if (m) {
    const num = m[1] || m[2];
    return isId
      ? `Bab ${num} ditandai sebagai draf selesai`
      : `Chapter ${num} marked as completed`;
  }

  // 4. Chapter N moved to revision
  m = seg.match(
    /^(?:Chapter\s+(\d+)\s+moved to revision|Bab\s+(\d+)\s+dipindahkan ke tahap revisi)$/i
  );
  if (m) {
    const num = m[1] || m[2];
    return isId
      ? `Bab ${num} dipindahkan ke tahap revisi`
      : `Chapter ${num} moved to revision`;
  }

  // 5. Updated Chapter N
  m = seg.match(/^(?:Updated Chapter|Memperbarui Bab)\s+(\d+)$/i);
  if (m) {
    return isId ? `Memperbarui Bab ${m[1]}` : `Updated Chapter ${m[1]}`;
  }

  // 6. Project status changed to <status>
  m = seg.match(/^(?:Project status changed to|Status proyek diubah menjadi)\s+(.+)$/i);
  if (m) {
    const displayStatus = translateStatus(lang, m[1]);
    return isId
      ? `Status proyek diubah menjadi ${displayStatus}`
      : `Project status changed to ${displayStatus}`;
  }

  // 7. +N words added to manuscript
  m = seg.match(
    /^\+?([0-9.,\s]+)\s+(?:words?\s+added to manuscript|kata\s+ditambahkan ke naskah)$/i
  );
  if (m) {
    const count = parseLocalizedInteger(m[1]);
    if (count !== null) {
      return isId
        ? `+${count.toLocaleString(locale)} kata ditambahkan ke naskah`
        : `+${count.toLocaleString(locale)} ${count === 1 ? 'word' : 'words'} added to manuscript`;
    }
  }

  // 8. Overall completeness: old% → new% (+delta%)
  m = seg.match(
    /^(?:Overall completeness|Total kelengkapan):\s*([0-9.,]+)%\s*→\s*([0-9.,]+)%\s*\(([+-]?[0-9.,]+)%\)$/i
  );
  if (m) {
    return isId
      ? `Total kelengkapan: ${m[1]}% → ${m[2]}% (${m[3]}%)`
      : `Overall completeness: ${m[1]}% → ${m[2]}% (${m[3]}%)`;
  }

  return seg;
}

/**
 * Dynamically localizes any persisted activity details string (including
 * semicolon-separated Auto-Input change lists) into the active UI language.
 */
export function localizeActivityDetails(
  lang: AppLanguage,
  rawDetails?: string
): string | undefined {
  if (!rawDetails || !rawDetails.trim()) return undefined;
  const segments = rawDetails
    .split(/;\s*/)
    .map((s) => localizeActivityDetailSegment(lang, s))
    .filter(Boolean);
  return segments.length > 0 ? segments.join('; ') : undefined;
}

