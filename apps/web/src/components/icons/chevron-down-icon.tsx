import type { IconProps } from './eye-icon';

// Downward chevron, for the select arrow. Same stroke style as the Design System "eye" icon.
export function ChevronDownIcon({ className = 'size-icon-md' }: IconProps) {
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
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}
