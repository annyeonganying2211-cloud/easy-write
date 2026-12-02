import React, { useState, useEffect } from 'react';
import { User, Shield, Sparkles, Feather } from 'lucide-react';
import { CharacterRole } from '../../types';
import { getOptimizedImageKitUrl } from '../../utils/imagekit';

interface CharacterAvatarProps {
  name: string;
  avatarUrl?: string;
  role?: CharacterRole;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  altText?: string;
}

const AVATAR_TRANSFORMS: Record<'sm' | 'md' | 'lg' | 'xl', number> = {
  sm: 96,
  md: 160,
  lg: 256,
  xl: 384,
};

export const CharacterAvatar: React.FC<CharacterAvatarProps> = ({
  name,
  avatarUrl,
  role = 'Supporting',
  size = 'md',
  className = '',
  altText,
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [avatarUrl]);

  const safeName = name || '';
  const initials = safeName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase())
    .join('') || 'CH';

  const sizeClasses: Record<string, string> = {
    sm: 'w-8 h-8 text-[11px]',
    md: 'w-12 h-12 text-sm',
    lg: 'w-16 h-16 text-base',
    xl: 'w-24 h-24 text-xl',
  };

  const containerClass = sizeClasses[size] || sizeClasses.md;
  const dim = AVATAR_TRANSFORMS[size] || AVATAR_TRANSFORMS.md;
  const optimizedAvatarSrc = getOptimizedImageKitUrl(avatarUrl, {
    width: dim,
    height: dim,
    cropMode: 'at_max',
    format: 'auto',
    quality: 85,
  });

  let roleColor = 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300';
  if (role === 'Protagonist') {
    roleColor = 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200 border-amber-300/40';
  } else if (role === 'Antagonist') {
    roleColor = 'bg-rose-100 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200 border-rose-300/40';
  } else if (role === 'Mentor') {
    roleColor = 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-200 border-indigo-300/40';
  }

  if (optimizedAvatarSrc && !hasError) {
    return (
      <div className={`relative overflow-hidden rounded-xl shadow-xs bg-neutral-100 dark:bg-neutral-800 shrink-0 border border-neutral-200/80 dark:border-neutral-700/80 ${containerClass} ${className}`}>
        <img
          src={optimizedAvatarSrc}
          alt={altText || `${name} illustration`}
          referrerPolicy="strict-origin-when-cross-origin"
          onError={() => setHasError(true)}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-xl border shrink-0 flex items-center justify-center font-editorial font-bold select-none ${roleColor} ${containerClass} ${className}`}
      role="img"
      aria-label={altText || `${name} avatar placeholder`}
    >
      <span>{initials}</span>
    </div>
  );
};
