import preview from '#.storybook/preview';
import { TASK_CATEGORIES } from '@hackathon/core';
import { expect } from 'storybook/test';
import { CATEGORY_ICONS } from '@/lib/task-icon';
import { ThemeMatrix } from '@/components/ui/story-support';
import { CategorySquare } from '@/components/ui/category-square';
import { messages } from '@/messages/pt-BR';

const meta = preview.meta({
  title: 'UI/CategorySquare',
  component: CategorySquare,
  tags: ['autodocs'],
  args: { category: 'school', icon: 'backpack' },
});

export const School = meta.story({
  name: 'Escola',
  play: async ({ canvasElement }) => {
    // Decorative: hidden from screen readers, the title beside it names the task.
    const square = canvasElement.querySelector('[data-category="school"]');
    await expect(square).toHaveAttribute('aria-hidden', 'true');
  },
});

/** The five categories beside their names, in the four themes (the axe check runs on all of them). */
export const AllCategories = meta.story({
  name: 'Todas as categorias',
  render: () => (
    <ThemeMatrix>
      <ul className="flex flex-col gap-2">
        {TASK_CATEGORIES.map((category) => (
          <li key={category} className="flex items-center gap-3 text-body text-ink">
            <CategorySquare category={category} icon={CATEGORY_ICONS[category]} />
            {messages.tasks.categories[category]}
          </li>
        ))}
      </ul>
    </ThemeMatrix>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('[data-category]')).toHaveLength(TASK_CATEGORIES.length * 4);
  },
});
