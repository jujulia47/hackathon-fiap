import { pairingLink } from '@hackathon/core';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { QR_QUIET_ZONE, QrCode, qrPath } from './qr-code';

describe('QrCode', () => {
  it('draws each dark module as a 1×1 square, moved by the quiet zone', () => {
    expect(qrPath([[true, false], [false, true]])).toBe(
      `M${QR_QUIET_ZONE} ${QR_QUIET_ZONE}h1v1h-1zM${QR_QUIET_ZONE + 1} ${QR_QUIET_ZONE + 1}h1v1h-1z`,
    );
  });

  it('keeps the Pergaminho colors in every theme: dark on light, never inverted', () => {
    render(
      <div data-theme="dark">
        <QrCode value={pairingLink('123456')} label="QR code do celular" />
      </div>,
    );
    expect(screen.getByRole('img', { name: 'QR code do celular' })).toHaveAttribute('data-theme', 'light');
  });

  it('is an image with its text alternative, ink on surface-card, with the 4-module quiet zone', () => {
    render(<QrCode value={pairingLink('123456')} label="QR code do celular" />);
    const svg = screen.getByRole('img', { name: 'QR code do celular' });
    const [, , width, height] = (svg.getAttribute('viewBox') ?? '').split(' ').map(Number);
    // The link has 34 bytes: version 3 (29 modules) at error correction M; plus 4 modules on each side.
    expect(width).toBe(29 + 2 * QR_QUIET_ZONE);
    expect(height).toBe(width);
    expect(svg.querySelector('rect')).toHaveClass('fill-surface-card');
    expect(svg.querySelector('path')).toHaveClass('fill-ink');
    // Nothing dark inside the quiet zone: the first module starts at 4,4 (a finder pattern's corner).
    expect(svg.querySelector('path')?.getAttribute('d')).toMatch(new RegExp(`^M${QR_QUIET_ZONE} ${QR_QUIET_ZONE}h1`));
  });
});
