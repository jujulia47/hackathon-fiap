import preview from '#.storybook/preview';
import { AlertIcon, CheckCircleIcon, CircleIcon, HourglassIcon, InfoIcon } from '@/components/icons';
import { ThemeMatrix } from '@/components/ui/story-support';
import { Badge, BADGE_VARIANTS, type BadgeVariant } from './badge';

// Sample texts of the stories (not screens of the app).
const SAMPLES: Record<BadgeVariant, { text: string; icon: React.ReactElement }> = {
  neutral: { text: 'Rascunho', icon: <CircleIcon className="size-icon-sm" /> },
  info: { text: 'Novo', icon: <InfoIcon className="size-icon-sm" /> },
  success: { text: 'Pronto', icon: <CheckCircleIcon className="size-icon-sm" /> },
  warning: { text: 'Aguardando', icon: <HourglassIcon className="size-icon-sm" /> },
  error: { text: 'Falhou', icon: <AlertIcon className="size-icon-sm" /> },
};

const meta = preview.meta({
  title: 'UI/Badge',
  component: Badge,
  tags: ['autodocs'],
  args: { variant: 'neutral', icon: SAMPLES.neutral.icon, children: SAMPLES.neutral.text },
  argTypes: { variant: { control: 'select', options: BADGE_VARIANTS } },
});

export const Neutral = meta.story({});
export const Info = meta.story({ args: { variant: 'info', icon: SAMPLES.info.icon, children: SAMPLES.info.text } });
export const Success = meta.story({
  args: { variant: 'success', icon: SAMPLES.success.icon, children: SAMPLES.success.text },
});
export const Warning = meta.story({
  args: { variant: 'warning', icon: SAMPLES.warning.icon, children: SAMPLES.warning.text },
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
