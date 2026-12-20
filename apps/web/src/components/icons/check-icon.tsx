import type { IconProps } from './eye-icon';

// Check mark, for the checked checkbox. Same stroke style as the Design System "eye" icon.
export function CheckIcon({ className = 'size-icon-md' }: IconProps) {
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
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}
