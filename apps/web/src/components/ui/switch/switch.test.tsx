import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Switch } from './switch';

describe('Switch', () => {
  it('toggles aria-checked on click, on its label and with the keyboard', async () => {
    const onCheckedChange = vi.fn();
    render(<Switch label="Lembretes" onCheckedChange={onCheckedChange} />);
    const control = screen.getByRole('switch', { name: 'Lembretes' });
    expect(control).toHaveAttribute('aria-checked', 'false');

    await userEvent.click(control);
    expect(control).toHaveAttribute('aria-checked', 'true');

    await userEvent.click(screen.getByText('Lembretes'));
    expect(control).toHaveAttribute('aria-checked', 'false');

    control.focus();
    await userEvent.keyboard(' ');
    expect(control).toHaveAttribute('aria-checked', 'true');
    expect(onCheckedChange.mock.calls).toEqual([[true], [false], [true]]);
  });

  it('controlled: follows checked and only reports the change', async () => {
    const onCheckedChange = vi.fn();
    render(<Switch label="Lembretes" checked={false} onCheckedChange={onCheckedChange} />);
    await userEvent.click(screen.getByRole('switch'));
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
  });

  it('sends its value in a form only while on', async () => {
    const { container } = render(
      <form>
        <Switch label="Lembretes" name="reminders" />
      </form>,
    );
    const form = container.querySelector('form') as HTMLFormElement;
    expect(new FormData(form).get('reminders')).toBeNull();
    await userEvent.click(screen.getByRole('switch'));
    expect(new FormData(form).get('reminders')).toBe('on');
  });

  it('disabled does not toggle', async () => {
    render(<Switch label="Lembretes" disabled />);
    await userEvent.click(screen.getByRole('switch'));
    expect(screen.getByRole('switch')).toHaveAttribute('aria-checked', 'false');
  });
});
