import type { Project, Activity, UserSettings } from '../types/index.js';

export const initialProjects: Project[] = [];

export const initialActivities: Activity[] = [];

export const defaultUserSettings: UserSettings = {
  authorName: 'Aria Thorne',
  penName: 'A. R. Thorne',
  dailyGoal: 1000,
  theme: 'light',
  themePreference: 'system',
  sidebarCollapsed: false,
  dashboardWidgets: {
    stats: true,
    completeness: true,
    recentProjects: true,
    recentActivity: true,
    continueWriting: true,
    streak: true,
    chart: true,
  },
  autoCapitalizeEnabled: true,
  proofreadingEnabled: true,
  proofreadingLanguage: 'auto',
  proofreadingIgnoredWords: [],
};
