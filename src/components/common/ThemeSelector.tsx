import React from 'react';
import { useApp } from '../../context/AppContext';
import { ThemePreference } from '../../types';
import { Sun, Moon, Laptop } from 'lucide-react';

interface ThemeSelectorProps {
  compact?: boolean;
  className?: string;
}

export const ThemeSelector: React.FC<ThemeSelectorProps> = ({ compact = false, className = '' }) => {
  const { themePreference, setThemePreference, resolvedTheme, t } = useApp();

  const options: Array<{ id: ThemePreference; label: string; icon: React.FC<any>; title: string }> = [
    { id: 'light', label: t('settings.lightTheme'), icon: Sun, title: t('settings.lightTheme') },
    { id: 'dark', label: t('settings.darkTheme'), icon: Moon, title: t('settings.darkTheme') },
    {
      id: 'system',
      label: t('settings.systemTheme'),
      icon: Laptop,
      title: `${t('settings.systemTheme')} (${resolvedTheme === 'dark' ? t('settings.darkTheme') : t('settings.lightTheme')})`,
    },
  ];

  if (compact) {
    return (
      <div
        className={`inline-flex items-center p-0.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 border border-neutral-200/80 dark:border-neutral-700/80 ${className}`}
        role="group"
        aria-label="Theme selection"
      >
        {options.map((opt) => {
          const Icon = opt.icon;
          const isActive = themePreference === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setThemePreference(opt.id)}
              className={`p-1.5 rounded-md transition-all ${
                isActive
                  ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-50 shadow-xs font-medium'
                  : 'text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200'
              }`}
              title={opt.title}
              aria-pressed={isActive}
              aria-label={opt.title}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={`grid grid-cols-3 gap-2 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-800/80 border border-neutral-200/80 dark:border-neutral-700/80 ${className}`}
      role="group"
      aria-label="Theme preference selector"
    >
      {options.map((opt) => {
        const Icon = opt.icon;
        const isActive = themePreference === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setThemePreference(opt.id)}
            className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium transition-all ${
              isActive
                ? 'bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-xs border border-neutral-200/60 dark:border-neutral-700/60 font-semibold'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'
            }`}
            aria-pressed={isActive}
            title={opt.title}
          >
            <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-amber-600 dark:text-amber-400' : ''}`} />
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
};
