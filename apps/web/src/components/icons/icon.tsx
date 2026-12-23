import { ICONS, type IconName } from '@hackathon/icons';

export interface IconProps {
  name: IconName;
  /** Size and color come from classes: size-icon-* and text-* (the stroke is currentColor). */
  className?: string;
  /**
   * Accessible name, for an icon shown alone. Without it the icon is decorative and hidden from
   * screen readers (the text next to it says what it means).
   */
  label?: string;
}

/** A Design System icon (packages/icons): 2px round stroke on a 24×24 grid, in the text color. */
export function Icon({ name, className = 'size-icon-md', label }: IconProps) {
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
      focusable="false"
      className={className}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {ICONS[name].map((shape, index) =>
        shape.kind === 'path' ? (
          <path key={index} d={shape.d} />
        ) : (
          <circle key={index} cx={shape.cx} cy={shape.cy} r={shape.r} />
        ),
      )}
    </svg>
  );
}
