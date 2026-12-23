import preview from '#.storybook/preview';
import type { IconName } from '@/components/icons';
import { ThemeMatrix } from '@/components/ui/story-support';
import { Badge, BADGE_VARIANTS, CountBadge, type BadgeVariant } from '@/components/ui/badge';

// Sample texts of the stories (not screens of the app).
const SAMPLES: Record<BadgeVariant, { text: string; icon: IconName }> = {
  neutral: { text: 'A fazer', icon: 'clock' },
  muted: { text: 'Pausada', icon: 'pause' },
  active: { text: 'Fazendo', icon: 'play' },
  pending: { text: 'Aguardando', icon: 'clock' },
  help: { text: 'Em revisão', icon: 'pencil' },
  success: { text: 'Feita', icon: 'check' },
  outline: { text: 'Cancelada', icon: 'close' },
  error: { text: 'Falhou', icon: 'alert' },
};

const meta = preview.meta({
  title: 'UI/Badge',
  component: Badge,
  tags: ['autodocs'],
  args: { variant: 'neutral', icon: SAMPLES.neutral.icon, children: SAMPLES.neutral.text },
  argTypes: { variant: { control: 'select', options: BADGE_VARIANTS } },
});

export const Neutral = meta.story({});
export const Success = meta.story({
  args: { variant: 'success', icon: SAMPLES.success.icon, children: SAMPLES.success.text },
});
export const Pending = meta.story({
  args: { variant: 'pending', icon: SAMPLES.pending.icon, children: SAMPLES.pending.text },
});
export const Error = meta.story({ args: { variant: 'error', icon: SAMPLES.error.icon, children: SAMPLES.error.text } });

export const AllStates = meta.story({
  name: 'Todos os estados',
  render: () => (
    <ThemeMatrix>
      <div className="flex flex-wrap gap-2">
        {BADGE_VARIANTS.map((variant) => (
          <Badge key={variant} variant={variant} icon={SAMPLES[variant].icon}>
            {SAMPLES[variant].text}
          </Badge>
        ))}
      </div>
    </ThemeMatrix>
  ),
});

/** The numeric counter of the side menu (Alertas): decorative, the link's name carries the count. */
export const Count = meta.story({
  name: 'Contador',
  render: () => (
    <ThemeMatrix>
      <p className="flex items-center gap-2 text-body text-ink">
        Alertas <CountBadge count={3} /> <CountBadge count={12} />
      </p>
    </ThemeMatrix>
  ),
});
