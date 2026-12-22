import type { AvatarColor } from '@hackathon/core';
import { render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { AvatarColorPicker } from './avatar-color-picker';

function Harness({ initial = null, onChange }: { initial?: AvatarColor | null; onChange?: (color: AvatarColor) => void }) {
  const [value, setValue] = useState<AvatarColor | null>(initial);
  return (
    <AvatarColorPicker
      legend="Cor"
      name="color"
      previewName="Ana Souza"
      value={value}
      onChange={(color) => {
        setValue(color);
        onChange?.(color);
      }}
    />
  );
}

describe('AvatarColorPicker', () => {
  it('is a radio group named by the legend, with the 8 colors named in Portuguese', () => {
    render(<Harness />);
    const group = screen.getByRole('radiogroup', { name: 'Cor' });
    expect(group).toBeInTheDocument();
    const names = screen.getAllByRole('radio').map((radio) => radio.closest('label')?.textContent);
    expect(names).toEqual(['Terracota', 'Floresta', 'Ouro', 'Crepúsculo', 'Ameixa', 'Petróleo', 'Rosa', 'Ardósia'].map((name) => `AS${name}`));
  });

  it('selects a color on click', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: /Ouro/ }));
    expect(onChange).toHaveBeenCalledWith('gold');
    expect(screen.getByRole('radio', { name: /Ouro/ })).toBeChecked();
  });

  it('moves between the options with the arrow keys, choosing as it goes', async () => {
    const onChange = vi.fn();
    render(<Harness initial="forest" onChange={onChange} />);
    await userEvent.tab();
    expect(screen.getByRole('radio', { name: /Floresta/ })).toHaveFocus();

    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: /Ouro/ })).toHaveFocus();
    expect(screen.getByRole('radio', { name: /Ouro/ })).toBeChecked();

    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(screen.getByRole('radio', { name: /Terracota/ })).toBeChecked();
    expect(onChange).toHaveBeenLastCalledWith('terracotta');
  });

  it('shows the error of the group and links it as a description', () => {
    render(
      <AvatarColorPicker legend="Cor" name="c" previewName="" value={null} onChange={() => {}} error="Escolha uma cor." />,
    );
    expect(screen.getByRole('radiogroup', { name: 'Cor' })).toHaveAccessibleDescription(/Escolha uma cor\./);
  });
});
