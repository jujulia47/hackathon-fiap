import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Checkbox } from '@/components/ui/checkbox';
import { FieldGroup } from './field-group';

describe('FieldGroup', () => {
  it('is a group named by its legend, described by hint and error', () => {
    render(
      <FieldGroup id="days" legend="Dias da semana" hint="Marque os dias." error="Escolha pelo menos um dia.">
        <Checkbox label="Seg" />
      </FieldGroup>,
    );
    const group = screen.getByRole('group', { name: 'Dias da semana' });
    expect(group).toHaveAttribute('aria-describedby', 'days-hint days-errors');
    expect(group).toHaveAccessibleDescription('Marque os dias. Erro: Escolha pelo menos um dia.');
  });

  it('disabled reaches every option', () => {
    render(
      <FieldGroup legend="Dias" disabled>
        <Checkbox label="Seg" />
      </FieldGroup>,
    );
    expect(screen.getByRole('checkbox', { name: 'Seg' })).toBeDisabled();
  });
});
