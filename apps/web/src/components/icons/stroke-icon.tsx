import type { ReactNode } from 'react';
import type { IconProps } from './eye-icon';

/** Same stroke as the Design System "eye" icon: 24 grid, 2px round stroke, currentColor. */
export function StrokeIcon({ className = 'size-icon-md', children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {children}
    </svg>
  );
}
