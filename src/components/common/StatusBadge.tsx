import React from 'react';
import { ProjectStatus, ChapterStatus } from '../../types';
import { useApp } from '../../context/AppContext';
import { translateStatus } from '../../utils/i18n';

interface StatusBadgeProps {
  status: ProjectStatus | ChapterStatus | string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const { language } = useApp();
  // Editorial unboxed status presentation with subtle status indicator dot and accessible text
  let dotColor = 'bg-neutral-400';
  let textColor = 'text-neutral-600 dark:text-neutral-400';

  switch (status) {
    case 'Drafting':
      dotColor = 'bg-amber-500';
      textColor = 'text-amber-700 dark:text-amber-400';
      break;
    case 'Revising':
      dotColor = 'bg-sky-500';
      textColor = 'text-sky-700 dark:text-sky-400';
      break;
    case 'Draft complete':
      dotColor = 'bg-teal-500';
      textColor = 'text-teal-700 dark:text-teal-400';
      break;
    case 'Completed':
    case 'Final':
      dotColor = 'bg-emerald-500';
      textColor = 'text-emerald-700 dark:text-emerald-400';
      break;
    case 'Planning':
    case 'Outlined':
      dotColor = 'bg-indigo-500';
      textColor = 'text-indigo-700 dark:text-indigo-400';
      break;
    case 'Idea':
    case 'Planned':
      dotColor = 'bg-purple-500';
      textColor = 'text-purple-700 dark:text-purple-400';
      break;
    case 'On Hold':
      dotColor = 'bg-rose-500';
      textColor = 'text-rose-700 dark:text-rose-400';
      break;
    default:
      break;
  }

  const textSize = size === 'sm' ? 'text-xs' : 'text-xs font-medium';

  return (
    <span className={`inline-flex items-center gap-1.5 ${textSize} ${textColor}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} aria-hidden="true" />
      <span>{translateStatus(language, status)}</span>
    </span>
  );
};
