export type ProjectStatus = 'Idea' | 'Planning' | 'Drafting' | 'Revising' | 'Completed' | 'On Hold';

export type ProjectTemplate = 'Novel' | 'Short Story' | 'Fanfiction' | 'Script' | 'Poetry' | 'Custom';

export type ComponentStatus = 'Not Started' | 'In Progress' | 'Complete';

export interface ProjectComponent {
  id: string;
  name: string;
  key: 'concept' | 'synopsis' | 'worldbuilding' | 'characters' | 'plot' | 'outline' | 'draft' | 'revision' | 'finalization';
  weight: number; // percentage, e.g. 15
  completionPercentage: number; // 0 to 100
  status: ComponentStatus;
  notes?: string;
}

export type ChapterStatus = 'Planned' | 'Outlined' | 'Drafting' | 'Draft complete' | 'Revising' | 'Final';

export interface Scene {
  id: string;
  chapterId: string;
  title: string;
  summary: string;
  wordCount: number;
  status: 'Planned' | 'Drafted' | 'Revised';
  order: number;
}

export type TextAlignment = 'left' | 'center' | 'right' | 'justify';
export type LineSpacingPreset = 1.15 | 1.5 | 1.75 | 2.0;
export type ParagraphSpacingPreset = 'compact' | 'normal' | 'relaxed';
export type EditorFontFamily = 'serif' | 'sans' | 'mono';

export interface ChapterFormatting {
  textAlign: TextAlignment;
  lineHeight: LineSpacingPreset;
  paragraphSpacing: ParagraphSpacingPreset;
  firstLineIndentPx: number;
  fontSizePx: number;
  fontFamily: EditorFontFamily;
}

export interface Chapter {
  id: string;
  projectId: string;
  chapterNumber: number;
  title: string;
  summary: string;
  content?: string;
  contentHtml?: string;
  formatting?: ChapterFormatting;
  status: ChapterStatus;
  wordCount: number;
  savedWordCount?: number;
  targetWordCount: number;
  completionPercentage: number;
  notes?: string;
  scenes: Scene[];
  lastUpdated: string;
  lastSavedAt?: string;
  order: number;
}

export type ChapterSnapshotSource = 'auto' | 'manual' | 'restore-backup';

export interface ChapterSnapshot {
  id: string;
  projectId: string;
  chapterId: string;
  chapterNumber: number;
  title: string;
  content: string;
  contentHtml?: string;
  formatting?: ChapterFormatting;
  wordCount: number;
  label?: string;
  source: ChapterSnapshotSource;
  savedAt: string;
  createdAt: string;
}

export type CharacterRole = 'Protagonist' | 'Antagonist' | 'Supporting' | 'Minor' | 'Mentor';

export interface CharacterRelationship {
  id: string;
  targetCharacterId: string;
  targetCharacterName: string;
  type: string; // e.g., 'Rival', 'Ally', 'Sibling', 'Mentor', 'Love Interest'
  description: string;
}

export interface Character {
  id: string;
  projectId: string;
  name: string;
  nickname?: string;
  age?: string;
  gender?: string;
  occupation?: string;
  role: CharacterRole;
  appearance: string;
  personality: string;
  background: string;
  story: {
    goals: string;
    motivation: string;
    conflict: string;
    characterArc: string;
    strengths: string;
    weaknesses: string;
    secrets: string;
    importantEvents: string;
  };
  relationships: CharacterRelationship[];
  isFavorite?: boolean;
  avatarUrl?: string;
  illustrationImageId?: string;
  illustrationAlt?: string;
  createdAt: string;
  updatedAt: string;
}

export type WorldCategory = 'Location' | 'Lore' | 'Magic/Tech' | 'Culture' | 'Factions' | 'Timeline' | 'General';

export interface WorldbuildingEntry {
  id: string;
  projectId: string;
  title: string;
  category: WorldCategory;
  content: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export type PlotAct =
  | 'Act I — Setup'
  | 'Act II — Confrontation'
  | 'Midpoint'
  | 'Act III — Climax'
  | 'Resolution'
  | 'Subplot';

export type PlotStatus = 'Idea' | 'Planned' | 'Linked' | 'Drafted' | 'Complete';

export interface PlotPoint {
  id: string;
  projectId: string;
  title: string;
  act: PlotAct;
  summary: string;
  conflict?: string;
  outcome?: string;
  linkedChapterId?: string;
  status: PlotStatus;
  order: number;
  createdAt: string;
  updatedAt: string;
}

export interface Note {
  id: string;
  projectId: string;
  title: string;
  content: string;
  tags: string[];
  isPinned: boolean;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WritingSession {
  id: string;
  projectId: string;
  date: string; // YYYY-MM-DD
  wordsAdded: number;
  durationMinutes: number;
}

export interface Activity {
  id: string;
  projectId: string;
  projectName: string;
  timestamp: string;
  action: string;
  objectType: 'project' | 'chapter' | 'character' | 'worldbuilding' | 'note' | 'plot' | 'status' | 'wordcount';
  objectTitle?: string;
  wordsAdded: number;
  progressDelta: number; // e.g. +2%
  details?: string;
  undoData?: any; // Snapshot for one-click Undo
}

export interface Project {
  id: string;
  title: string;
  subtitle?: string;
  description: string;
  genre: string;
  status: ProjectStatus;
  template: ProjectTemplate;
  targetWordCount: number;
  currentWordCount: number;
  targetChapterCount: number;
  currentChapterCount: number;
  targetCompletionDate?: string;
  dailyWritingGoal: number;
  coverImage?: string;
  coverImageId?: string;
  coverImageAlt?: string;
  projectColor: string;
  tags: string[];
  isFavorite: boolean;
  isArchived: boolean;
  isExample?: boolean;
  overallCompleteness: number; // 0 to 100, always derived!
  components: ProjectComponent[];
  chapters: Chapter[];
  characters: Character[];
  worldbuilding: WorldbuildingEntry[];
  notes: Note[];
  plotOutline?: string;
  plotPoints?: PlotPoint[];
  createdAt: string;
  updatedAt: string;
}

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export interface ImageMetadata {
  id: string;
  url: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  entityType?: 'project_cover' | 'character_illustration';
  entityId?: string;
  uploadedAt: string;
  altText?: string;
  cropData?: {
    x: number;
    y: number;
    scale: number;
  };
}

export interface UserSettings {
  authorName: string;
  penName: string;
  dailyGoal: number; // words per day
  theme?: 'light' | 'dark'; // legacy
  themePreference: ThemePreference;
  sidebarCollapsed: boolean;
  dashboardWidgets: {
    stats: boolean;
    completeness: boolean;
    recentProjects: boolean;
    recentActivity: boolean;
    continueWriting: boolean;
    streak: boolean;
    chart: boolean;
  };
  loginDates?: string[];
  workingDates?: string[];
  bestLoginStreak?: number;
  bestWorkingStreak?: number;
  idleTimeoutMinutes?: number; // 0 = disabled, default 30
  autoCapitalizeEnabled?: boolean;
  proofreadingEnabled?: boolean;
  proofreadingLanguage?: 'auto' | 'en' | 'id';
  proofreadingIgnoredWords?: string[];
}

export type SecurityRiskLevel = 'low' | 'medium' | 'high';

export interface DatabaseProviderInfo {
  provider: 'cloudflare-d1' | 'local-d1-sqlite';
  configured: boolean;
  databaseIdMasked: string | null;
}

export interface LoginRiskInfo {
  riskLevel: SecurityRiskLevel;
  riskScore: number;
  reasons: string[];
  isNewDevice: boolean;
  isNewNetwork: boolean;
}

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  emailVerified: boolean;
  authMode: 'google_oauth';
}

export interface SecuritySessionInfo {
  sessionId: string;
  deviceLabel: string;
  ipMasked: string;
  createdAt: string;
  expiresAt: string;
  emailVerified: boolean;
  risk: LoginRiskInfo;
  activeSessionCount: number;
  database: DatabaseProviderInfo;
  user?: AppUser;
}

export interface ActiveSessionItem {
  sessionId: string;
  deviceLabel: string;
  ipMasked: string;
  riskLevel: SecurityRiskLevel;
  riskReasons: string[];
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface SecurityAuditEventItem {
  id: string;
  eventType: string;
  riskLevel: SecurityRiskLevel;
  deviceLabel: string;
  ipMasked: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface SecurityOverviewData {
  currentSessionId: string | null;
  emailVerified: boolean;
  database: DatabaseProviderInfo;
  sessions: ActiveSessionItem[];
  auditLogs: SecurityAuditEventItem[];
}

export interface CollaboratorPresence {
  id: string;
  name: string;
  color: string;
  activeProjectId?: string;
  activeSection?: string;
  lastSeen: number;
  isCurrentUser?: boolean;
}

export interface AutoInputParseResult {
  detectedProjectId: string | null;
  detectedProjectTitle: string | null;
  confidence: number; // 0 to 1
  actionType: 
    | 'word_count'
    | 'chapter_completion'
    | 'scene_completion'
    | 'character_create'
    | 'character_update'
    | 'status_change'
    | 'revision'
    | 'general_note';
  summary: string;
  wordsAdded: number;
  targetChapterNumber?: number;
  targetChapterTitle?: string;
  newStatus?: ProjectStatus | ChapterStatus;
  characterData?: {
    name: string;
    role?: CharacterRole;
    description?: string;
  };
  noteContent?: string;
  projectedProgressDelta: number;
  changesDescription: string[];
}
