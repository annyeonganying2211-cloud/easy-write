import React, { useState, useEffect } from 'react';
import { BookOpen } from 'lucide-react';

interface ProjectCoverProps {
  title: string;
  coverImage?: string;
  coverImageAlt?: string;
  projectColor?: string;
  className?: string;
  aspectRatio?: 'book' | 'square' | 'wide';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const ProjectCover: React.FC<ProjectCoverProps> = ({
  title,
  coverImage,
  coverImageAlt,
  projectColor = '#d97706',
  className = '',
  aspectRatio = 'book',
  size = 'md',
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [coverImage]);

  // Compute initials (up to 2 letters)
  const safeTitle = title || '';
  const initials = safeTitle
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase())
    .join('') || 'EW';

  // Size definitions matching 512x800 px book cover aspect ratio (16:25 = 0.64)
  const sizeClasses: Record<string, string> = {
    sm: 'w-10 aspect-[16/25] text-xs',
    md: 'w-16 aspect-[16/25] text-sm',
    lg: 'w-32 aspect-[16/25] text-base',
    xl: 'w-44 aspect-[16/25] text-xl',
  };

  const containerClass = sizeClasses[size] || sizeClasses.md;

  if (coverImage && !hasError) {
    return (
      <div className={`relative overflow-hidden rounded-md shadow-xs bg-neutral-100 dark:bg-neutral-800 shrink-0 ${containerClass} ${className}`}>
        <img
          src={coverImage}
          alt={coverImageAlt || `${title} cover art`}
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute inset-0 ring-1 ring-inset ring-black/10 dark:ring-white/10 rounded-md pointer-events-none" />
      </div>
    );
  }

  // Visually attractive generated placeholder using project initials, color, and book icon
  return (
    <div
      className={`relative overflow-hidden rounded-md shadow-xs shrink-0 flex flex-col justify-between p-2 select-none ${containerClass} ${className}`}
      style={{
        background: `linear-gradient(145deg, ${projectColor}dd, ${projectColor}99)`,
      }}
      role="img"
      aria-label={`${title} cover placeholder`}
    >
      <div className="flex items-center justify-between opacity-80 text-white">
        <BookOpen className="w-3.5 h-3.5" />
        <span className="font-mono text-[9px] uppercase tracking-wider font-semibold">Book</span>
      </div>

      <div className="my-auto text-center">
        <span className="font-editorial font-bold text-white tracking-wider drop-shadow-xs">
          {initials}
        </span>
      </div>

      <div className="truncate text-[9px] font-sans text-white/90 font-medium text-center border-t border-white/20 pt-0.5">
        {title}
      </div>

      <div className="absolute inset-0 ring-1 ring-inset ring-black/15 rounded-md pointer-events-none" />
    </div>
  );
};
