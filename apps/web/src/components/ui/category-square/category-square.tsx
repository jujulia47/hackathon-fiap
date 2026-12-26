import type { TaskCategory } from '@hackathon/core';
import type { IconName } from '@hackathon/icons';
import { Icon } from '@/components/icons';
import { cx } from '@/components/ui/class-names';

// Whole class names, one per category: Tailwind only finds the ones written out in the source.
const CATEGORY_CLASSES: Record<TaskCategory, string> = {
  home: 'bg-category-home-surface text-category-home-ink',
  school: 'bg-category-school-surface text-category-school-ink',
  self_care: 'bg-category-self_care-surface text-category-self_care-ink',
  family: 'bg-category-family-surface text-category-family-ink',
  leisure: 'bg-category-leisure-surface text-category-leisure-ink',
};

export type CategorySquareProps = {
  category: TaskCategory;
  /** The task's icon, drawn in the category's ink. */
  icon: IconName;
  className?: string;
};

/**
 * The square of the task's category (colored layer, docs/design-system): category-<key>-surface with
 * the icon in category-<key>-ink, 40px with a 24px icon. In the high contrast themes the surface is
 * the card's and the square gets the line edge (surface-edge). Decorative: the title beside it names
 * the task, so it is hidden from screen readers.
 */
export function CategorySquare({ category, icon, className }: CategorySquareProps) {
  return (
    <span
      aria-hidden="true"
      data-category={category}
      className={cx(
        'inline-flex size-control-md shrink-0 items-center justify-center rounded-md surface-edge',
        CATEGORY_CLASSES[category],
        className,
      )}
    >
      <Icon name={icon} className="size-icon-md" />
    </span>
  );
}
