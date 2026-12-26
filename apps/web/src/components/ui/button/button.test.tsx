import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { inlineLinkClass, linkClass } from '@/components/interactive-styles';
import { Button } from './button';
import { ButtonLink } from './button-link';

describe('Button', () => {
  it('calls onClick when it can act', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Salvar</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('while loading: aria-busy, the loading name, and clicks blocked', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Salvar
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Carregando…' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('while loading, a submit button does not send its form', async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    render(
      <form onSubmit={(event) => onSubmit(event.nativeEvent as SubmitEvent)}>
        <Button type="submit" loading loadingText="Entrando…">
          Entrar
        </Button>
      </form>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Entrando…' }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('keeps the content in place (hidden) so the width does not change', () => {
    render(<Button loading>Salvar rotina</Button>);
    expect(screen.getByText('Salvar rotina').closest('span')).toHaveClass('invisible');
  });

  it('defaults to type="button"', () => {
    render(<Button>Salvar</Button>);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });

  // "Link solto, sem sublinhado; link dentro de frase, sublinhado" (docs/design-system/README.md).
  // The computed style, at rest, on hover and with focus, is checked in the stories (UI/Button, UI/Link).
  it('ghost, the loose link, is never underlined: as a button, as a link, and its label', () => {
    render(
      <>
        <Button variant="ghost">Ver a semana</Button>
        <ButtonLink href="/dashboard" variant="ghost">
          Ver o painel
        </ButtonLink>
      </>,
    );
    for (const element of [screen.getByRole('button', { name: 'Ver a semana' }), screen.getByRole('link', { name: 'Ver o painel' })]) {
      expect(element).toHaveClass('no-underline');
      expect(element.outerHTML).not.toMatch(/(^|[\s"'])underline/);
    }
  });
});

describe('link classes', () => {
  it('the loose link: no underline, 48px tap target, the hover background and the focus ring', () => {
    const classes = linkClass.split(/\s+/);
    expect(classes).toEqual(expect.arrayContaining(['no-underline', 'min-h-tap-target', 'text-primary-ink', 'hover:bg-surface-sunken', 'focus-visible:outline-focus']));
    expect(classes).not.toContain('underline');
  });

  it('the link inside a sentence: underlined, with the focus ring', () => {
    const classes = inlineLinkClass.split(/\s+/);
    expect(classes).toEqual(expect.arrayContaining(['underline', 'text-primary-ink', 'focus-visible:outline-focus']));
  });
});
