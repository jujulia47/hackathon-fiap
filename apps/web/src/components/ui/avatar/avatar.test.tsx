import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Avatar, initials } from './avatar';

describe('Avatar', () => {
  it('initials: first and last word', () => {
    expect(initials('Ana Luiza Souza')).toBe('AS');
    expect(initials('  leo ')).toBe('L');
    expect(initials('élida maria')).toBe('ÉM');
  });

  it('is an image named by the full name; the initials are hidden', () => {
    render(<Avatar name="Ana Luiza Souza" color="forest" />);
    const avatar = screen.getByRole('img', { name: 'Ana Luiza Souza' });
    expect(avatar).toHaveTextContent('AS');
    expect(avatar.firstElementChild).toHaveAttribute('aria-hidden', 'true');
    expect(avatar).toHaveClass('bg-forest');
  });

  it('an unknown color falls back to neutral', () => {
    render(<Avatar name="Leo" color="#123456" />);
    expect(screen.getByRole('img', { name: 'Leo' })).toHaveClass('bg-surface-sunken');
  });

  it('decorative: hidden from screen readers when the name is said next to it', () => {
    const { container } = render(<Avatar name="Leo" decorative />);
    expect(screen.queryByRole('img')).toBeNull();
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });
});
