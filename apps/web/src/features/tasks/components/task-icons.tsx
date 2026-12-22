import { StrokeIcon, type IconProps } from '@/components/icons';

// Icons of the task screens, with the stroke of the other icons (StrokeIcon: 24 grid, 2px round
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
