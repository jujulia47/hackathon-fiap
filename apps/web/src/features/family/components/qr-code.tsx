import { useMemo } from 'react';
import { encode } from 'uqr';
import { cx } from '@/components/ui/class-names';

/** The margin around the code, in modules: the quiet zone the QR standard (ISO/IEC 18004) asks for. */
export const QR_QUIET_ZONE = 4;

/** The dark modules as one SVG path, each module a 1×1 square, moved by the quiet zone. */
export function qrPath(modules: readonly (readonly boolean[])[]): string {
  let path = '';
  modules.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) path += `M${x + QR_QUIET_ZONE} ${y + QR_QUIET_ZONE}h1v1h-1z`;
    }),
  );
  return path;
}

export interface QrCodeProps {
  value: string;
  /** What the code is, for screen readers (the code itself must also be on the screen, as text). */
  label: string;
  className?: string;
}

/**
 * The QR's own theme, whatever the page's: Pergaminho (light), so the code is always dark on light.
 * Many scanners fail on an inverted code (light on dark), which the dark themes would draw. The
 * tokens read their variables where they are used, so data-theme on the <svg> fixes only its colors.
 * The one place with data-theme off the <html>, on purpose.
 */
export const QR_THEME = 'light';

/**
 * A QR code drawn as SVG: ink modules on surface-card of the Pergaminho theme, with the quiet zone.
 * The matrix comes from uqr (MIT); the drawing is ours, so the colors are tokens, not hex.
 * Error correction M (15%): enough for a screen photographed at an angle.
 */
export function QrCode({ value, label, className }: QrCodeProps) {
  const { size, path } = useMemo(() => {
    const qr = encode(value, { ecc: 'M', border: 0 });
    return { size: qr.size + 2 * QR_QUIET_ZONE, path: qrPath(qr.data) };
  }, [value]);

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      data-theme={QR_THEME}
      className={cx('aspect-square w-full', className)}
    >
      <rect width={size} height={size} className="fill-surface-card" />
      <path d={path} className="fill-ink" />
    </svg>
  );
}
