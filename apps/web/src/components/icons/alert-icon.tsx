import type { IconProps } from './eye-icon';

// Circle with an exclamation mark, for field errors. Same stroke style as the Design System "eye" icon.
export function AlertIcon({ className = 'size-icon-md' }: IconProps) {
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
      <circle cx="12" cy="12" r="9.5" />
      <path d="M12 7v6" />
      <path d="M12 16.5v.5" />
    </svg>
  );
}
