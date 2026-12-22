import type { IconProps } from './eye-icon';
import { StrokeIcon } from './stroke-icon';

// Icons of the tasks (the pictures a task can have) and of the task form, with the stroke of the other icons (StrokeIcon: 24 grid, 2px round
// stroke, currentColor). Family reuses FamilyIcon of the navigation.

/** Casa: a house with a door, unlike the navigation's "Início". */
export function HouseIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M4 10.5L12 4l8 6.5" />
      <path d="M6 9v11h12V9" />
      <path d="M10 20v-5h4v5" />
    </StrokeIcon>
  );
}

export function BookIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5z" />
      <path d="M12 6.5V19" />
    </StrokeIcon>
  );
}

export function HeartIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M12 20s-7.5-4.5-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.5 10c0 5.5-7.5 10-7.5 10z" />
    </StrokeIcon>
  );
}

export function BallIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <circle cx="12" cy="12" r="8" />
      <path d="M4.5 9.5c5 1.6 10 1.6 15 0M4.5 14.5c5-1.6 10-1.6 15 0" />
    </StrokeIcon>
  );
}

export function CrystalIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M3 9l4-5h10l4 5-9 11z" />
      <path d="M3 9h18" />
      <path d="M9.5 4L8 9l4 11 4-11-1.5-5" />
    </StrokeIcon>
  );
}

export function BackpackIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M6 10a6 6 0 0 1 12 0v10H6z" />
      <path d="M9.5 4.5a2.5 2.5 0 0 1 5 0" />
      <path d="M9 14h6v3H9z" />
    </StrokeIcon>
  );
}

export function ToothIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M7.5 4C5 4 4 6 4 8c0 3 1.5 4.5 2 7 .5 3 1 5 2.5 5S10 17 12 17s2 3 3.5 3 2-2 2.5-5c.5-2.5 2-4 2-7 0-2-1-4-3.5-4-2 0-2.5 1-4.5 1S9.5 4 7.5 4z" />
    </StrokeIcon>
  );
}

export function BedIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M3 19V6" />
      <path d="M3 15h18v4" />
      <path d="M21 15v-3a3 3 0 0 0-3-3h-7v6" />
      <circle cx="7" cy="12" r="1.5" />
    </StrokeIcon>
  );
}

export function BroomIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M20 4l-7 7" />
      <path d="M13 11c-2-1.5-5.5-.5-7 2l-2 7 7-2c2.5-1.5 3.5-5 2-7z" />
      <path d="M8.5 16.5L11 14" />
    </StrokeIcon>
  );
}

export function PlantIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M12 20v-9" />
      <path d="M12 11c0-3-2-5-6-5 0 3 2 5 6 5z" />
      <path d="M12 13c0-3 2-5 6-5 0 3-2 5-6 5z" />
      <path d="M8 20h8" />
    </StrokeIcon>
  );
}

export function ArrowUpIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M12 19V5" />
      <path d="M6 11l6-6 6 6" />
    </StrokeIcon>
  );
}

export function ArrowDownIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M12 5v14" />
      <path d="M6 13l6 6 6-6" />
    </StrokeIcon>
  );
}

export function TrashIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M4 7h16" />
      <path d="M10 4h4" />
      <path d="M6 7l1 13h10l1-13" />
      <path d="M10 11v5M14 11v5" />
    </StrokeIcon>
  );
}

export function MinusIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M5 12h14" />
    </StrokeIcon>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M12 5v14M5 12h14" />
    </StrokeIcon>
  );
}

export function ShowerIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M5 21V7a3 3 0 0 1 6 0" />
      <path d="M8 10h8l-1-3h-6z" />
      <path d="M10 14v1M13 14v2M16 14v1M11.5 18v1M14.5 18v1" />
    </StrokeIcon>
  );
}

export function ShirtIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M9 4l-5 3 2 4 2-1v10h8V10l2 1 2-4-5-3a3 3 0 0 1-6 0z" />
    </StrokeIcon>
  );
}

export function PlateIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <circle cx="12" cy="13" r="6" />
      <circle cx="12" cy="13" r="3" />
      <path d="M3 5v5M3 10v10M21 5c-1.5 1-2 3-2 5h2v10" />
    </StrokeIcon>
  );
}

export function PawIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M12 13c-3 0-5 3-5 5 0 1.5 1.5 2 2.5 2 1 0 1.5-.5 2.5-.5s1.5.5 2.5.5c1 0 2.5-.5 2.5-2 0-2-2-5-5-5z" />
      <circle cx="6" cy="10" r="1.5" />
      <circle cx="9.5" cy="6" r="1.5" />
      <circle cx="14.5" cy="6" r="1.5" />
      <circle cx="18" cy="10" r="1.5" />
    </StrokeIcon>
  );
}

export function ClockIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <circle cx="12" cy="13" r="7" />
      <path d="M12 9v4l2.5 2" />
      <path d="M4 5l3-2M20 5l-3-2" />
    </StrokeIcon>
  );
}

export function MoonIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
    </StrokeIcon>
  );
}

export function CoinIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <circle cx="12" cy="12" r="8" />
      <path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.5 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1 2-2.5 2c-1 0-2-.5-2.5-1.5" />
      <path d="M12 6.5V8M12 16v1.5" />
    </StrokeIcon>
  );
}

export function CartIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M3 4h2l2 11h11l2-8H6.5" />
      <circle cx="9" cy="19" r="1.5" />
      <circle cx="17" cy="19" r="1.5" />
    </StrokeIcon>
  );
}

export function PanIcon(props: IconProps) {
  return (
    <StrokeIcon {...props}>
      <path d="M3 11h14v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z" />
      <path d="M17 12h4" />
      <path d="M8 4c-1 1 1 2 0 3M12 4c-1 1 1 2 0 3" />
    </StrokeIcon>
  );
}
