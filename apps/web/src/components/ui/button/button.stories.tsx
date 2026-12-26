import preview from '#.storybook/preview';
import { expect, fn } from 'storybook/test';
import { Icon } from '@/components/icons';
import { ThemeMatrix } from '@/components/ui/story-support';
import { Button } from './button';
import { ButtonLink } from './button-link';
import { BUTTON_SIZES, BUTTON_VARIANTS } from './button-styles';

// Sample texts of the stories (not screens of the app).
const meta = preview.meta({
  title: 'UI/Button',
  component: Button,
  tags: ['autodocs'],
  args: { children: 'Salvar rotina', onClick: fn() },
  argTypes: {
    variant: { control: 'select', options: BUTTON_VARIANTS },
    size: { control: 'inline-radio', options: BUTTON_SIZES },
  },
});

export const Primary = meta.story({ args: { variant: 'primary' } });
export const Secondary = meta.story({ args: { variant: 'secondary' } });
/** The loose link look ("Ver a semana"): no underline, at rest, on hover and with focus. */
async function expectNoUnderline(canvasElement: HTMLElement) {
  for (const element of [canvasElement.querySelector('button, a'), ...canvasElement.querySelectorAll('button span, a span')]) {
    if (element) await expect(getComputedStyle(element).textDecorationLine).toBe('none');
  }
}

export const Ghost = meta.story({
  args: { variant: 'ghost', children: 'Ver a semana' },
  play: async ({ canvasElement }) => expectNoUnderline(canvasElement),
});
export const GhostHover = meta.story({
  name: 'Ghost: hover',
  args: { variant: 'ghost', children: 'Ver a semana' },
  parameters: { pseudo: { hover: true } },
  play: async ({ canvasElement }) => expectNoUnderline(canvasElement),
});
export const GhostFocus = meta.story({
  name: 'Ghost: foco',
  args: { variant: 'ghost', children: 'Ver a semana' },
  parameters: { pseudo: { focusVisible: true } },
  play: async ({ canvasElement }) => expectNoUnderline(canvasElement),
});
export const GhostAsLink = meta.story({
  name: 'Ghost como link',
  render: () => (
    <ButtonLink href="/dashboard" variant="ghost">
      Ver a semana
    </ButtonLink>
  ),
  play: async ({ canvasElement }) => expectNoUnderline(canvasElement),
});
export const Danger = meta.story({ args: { variant: 'danger', children: 'Excluir tarefa' } });
export const Small = meta.story({ args: { size: 'sm' } });
export const WithIcon = meta.story({ args: { icon: <Icon name="eye" className="size-icon-sm" />, children: 'Ver detalhes' } });

/**
 * Selectors of every style rule on the page, nested rules (media, layers, CSS nesting) included. A
 * nested style rule ("&:hover") is joined to its parents' selectors, so a stacked variant reads whole.
 */
function cssSelectors(): string[] {
  const selectors: string[] = [];
  const walk = (rules: CSSRuleList, parent = '') => {
    for (const rule of Array.from(rules)) {
      const path = rule instanceof CSSStyleRule ? `${parent} ${rule.selectorText}`.trim() : parent;
      if (rule instanceof CSSStyleRule) selectors.push(path);
      if ('cssRules' in rule) walk((rule as CSSGroupingRule).cssRules, path);
    }
  };
  for (const sheet of Array.from(document.styleSheets)) walk(sheet.cssRules);
  return selectors;
}

// The check guards against class names built at runtime, which Tailwind never generates.
export const Hover = meta.story({
  parameters: { pseudo: { hover: true } },
  play: async () => {
    const hover = cssSelectors().filter((selector) => selector.includes('hover\\:bg-primary-hover'));
    await expect(hover.some((selector) => selector.includes(':hover'))).toBe(true);
  },
});
export const Focus = meta.story({ name: 'Foco', parameters: { pseudo: { focusVisible: true } } });
export const Disabled = meta.story({ args: { disabled: true } });

export const Loading = meta.story({
  args: { loading: true },
  play: async ({ canvas, args, userEvent }) => {
    const button = canvas.getByRole('button', { name: 'Carregando…' });
    await expect(button).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(button);
    await expect(args.onClick).not.toHaveBeenCalled();
  },
});

export const AsLink = meta.story({
  name: 'Link com aparência de botão',
  render: () => (
    <div className="flex flex-wrap gap-4">
      {BUTTON_VARIANTS.map((variant) => (
        <ButtonLink key={variant} href="/signup" variant={variant}>
          Criar conta
        </ButtonLink>
      ))}
    </div>
  ),
});

function AllStatesGrid() {
  return (
    <div className="flex flex-col gap-4">
      {BUTTON_VARIANTS.map((variant) => (
        <div key={variant} className="flex flex-wrap items-center gap-4">
          <Button variant={variant}>Salvar</Button>
          <Button variant={variant} icon={<Icon name="eye" className="size-icon-sm" />}>
            Ver
          </Button>
          <Button variant={variant} data-story-hover>
            Hover
          </Button>
          <Button variant={variant} size="sm">
            Pequeno
          </Button>
          <Button variant={variant} disabled>
            Desabilitado
          </Button>
          <Button variant={variant} loading>
            Salvar
          </Button>
          <ButtonLink variant={variant} href="/signup">
            Link
          </ButtonLink>
        </div>
      ))}
    </div>
  );
}

// The buttons marked data-story-hover show the forced hover, in each of the four themes.
export const AllStates = meta.story({
  name: 'Todos os estados',
  parameters: { pseudo: { hover: '[data-story-hover]' } },
  render: () => (
    <ThemeMatrix>
      <AllStatesGrid />
    </ThemeMatrix>
  ),
});
