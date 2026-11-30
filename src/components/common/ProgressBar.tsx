import React from 'react';
import { formatPercentage } from '../../utils/completeness';

interface ProgressBarProps {
  percentage: number;
  heightClass?: string;
  color?: string;
  showLabel?: boolean;
  label?: string;
  className?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  percentage,
  heightClass = 'h-2',
  color,
  showLabel = false,
  label = 'Progress',
  className = '',
}) => {
  const safePct = Number.isFinite(percentage) ? Math.max(0, percentage) : 0;
  const barWidth = Math.min(100, safePct);
  const formatted = formatPercentage(safePct);

  return (
    <div className={`w-full ${className}`}>
      {showLabel && (
        <div className="flex justify-between items-center text-xs text-neutral-500 dark:text-neutral-400 mb-1">
          <span className="font-medium">{label}</span>
          <span className="font-mono tabular-nums font-semibold text-neutral-800 dark:text-neutral-200">
            {formatted}
          </span>
        </div>
      )}
      <div
        className={`w-full bg-neutral-200/80 dark:bg-neutral-800 rounded-full overflow-hidden ${heightClass}`}
        role="progressbar"
        aria-valuenow={Number(safePct.toFixed(1))}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${label}: ${formatted}`}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ease-out ${
            color ||
            (safePct >= 100
              ? 'bg-emerald-600 dark:bg-emerald-500'
              : 'bg-amber-600 dark:bg-amber-500')
          }`}
          style={{
            width: `${barWidth}%`,
            minWidth: barWidth > 0 && barWidth < 1 ? '2px' : undefined,
          }}
        />
      </div>
    </div>
  );
};

export const ProgressRing: React.FC<{
  percentage: number;
  size?: number;
  strokeWidth?: number;
  colorClass?: string;
}> = ({ percentage, size = 48, strokeWidth = 4, colorClass = 'text-amber-600 dark:text-amber-500' }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const safePct = Number.isFinite(percentage) ? Math.max(0, percentage) : 0;
  const clamped = Math.min(100, safePct);
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg className="transform -rotate-90" width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-neutral-200 dark:text-neutral-800"
          fill="transparent"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className={`${colorClass} transition-all duration-500 ease-out`}
          fill="transparent"
        />
      </svg>
      <span className="absolute font-mono text-[10px] font-semibold tabular-nums text-neutral-800 dark:text-neutral-200">
        {formatPercentage(safePct)}
      </span>
    </div>
  );
};
