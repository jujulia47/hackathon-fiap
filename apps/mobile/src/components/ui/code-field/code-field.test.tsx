import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { CodeField, normalizeCode } from '@/components/ui/code-field';
import { renderWithTheme } from '@/testing/render-with-theme';

afterEach(() => {
  jest.restoreAllMocks();
});

function Harness({ onComplete }: { onComplete: (code: string) => void }) {
  const [code, setCode] = useState('');
  return <CodeField label="Código de conexão" value={code} onChangeCode={setCode} onComplete={onComplete} />;
}

describe('normalizeCode', () => {
  it('keeps the digits, up to 6', () => {
    expect(normalizeCode('123 456')).toBe('123456');
    expect(normalizeCode('123-4567')).toBe('123456');
    expect(normalizeCode('ab1')).toBe('1');
  });
});

describe('CodeField', () => {
  it('is one field for screen readers, not six', async () => {
    await renderWithTheme(<Harness onComplete={() => {}} />);
    expect(screen.getAllByLabelText('Código de conexão')).toHaveLength(1);
  });

  it('number pad and one-time-code autofill on both platforms', async () => {
    await renderWithTheme(<Harness onComplete={() => {}} />);
    const input = screen.getByLabelText('Código de conexão');
    expect(input.props).toMatchObject({
      keyboardType: 'number-pad',
      textContentType: 'oneTimeCode',
      autoComplete: 'sms-otp',
    });
    expect(input.props.accessibilityHint).toBe('6 dígitos');
  });

  it('pasting the whole code fills it and completes once', async () => {
    const onComplete = jest.fn();
    await renderWithTheme(<Harness onComplete={onComplete} />);
    const input = screen.getByLabelText('Código de conexão');
    await fireEvent.changeText(input, '482 915');
    expect(screen.getByLabelText('Código de conexão').props.value).toBe('482915');
    expect(onComplete).toHaveBeenCalledWith('482915');
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('typing digit by digit completes on the sixth', async () => {
    const onComplete = jest.fn();
    await renderWithTheme(<Harness onComplete={onComplete} />);
    for (const value of ['4', '48', '482', '4829', '48291']) {
      await fireEvent.changeText(screen.getByLabelText('Código de conexão'), value);
    }
    expect(onComplete).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText('Código de conexão'), '482915');
    expect(onComplete).toHaveBeenCalledWith('482915');
  });

  it('an error is read with the field', async () => {
    await renderWithTheme(
      <CodeField label="Código de conexão" value="123" onChangeCode={() => {}} error="Esse código não existe" />,
    );
    expect(screen.getByLabelText('Código de conexão').props.accessibilityHint).toBe(
      'Erro: Esse código não existe. 6 dígitos',
    );
    expect(screen.getByText('Esse código não existe')).toBeOnTheScreen();
  });
});
