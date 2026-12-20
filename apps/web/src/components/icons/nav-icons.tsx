import type { IconProps } from './eye-icon';
import { StrokeIcon } from './stroke-icon';

// Icons of the guardians' navigation.

export function HomeIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M3 11l9-7 9 7" />
      <path d="M5 10v10h14V10" />
    </StrokeIcon>
  );
}

export function ConfirmIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8 12.5l2.5 2.5L16 9.5" />
    </StrokeIcon>
  );
}

export function ListIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <path d="M4 6h.5M4 12h.5M4 18h.5" />
    </StrokeIcon>
  );
}

export function CalendarIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <rect x="3.5" y="5" width="17" height="15" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </StrokeIcon>
  );
}

export function ChildIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <circle cx="12" cy="7" r="3" />
      <path d="M7 21v-5a5 5 0 0 1 10 0v5" />
    </StrokeIcon>
  );
}

export function SparkIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />
    </StrokeIcon>
  );
}

export function BellIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </StrokeIcon>
  );
}

export function FamilyIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <circle cx="8" cy="7" r="3" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M2.5 20c0-3.5 2.5-6 5.5-6s5.5 2.5 5.5 6M14 20c0-2.6 1.4-4.5 3-4.5s3.5 1.9 3.5 4.5" />
    </StrokeIcon>
  );
}
