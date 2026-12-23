import { Icon } from '@/components/icons';
import { messages } from '@/messages/pt-BR';
import { cx } from '@/components/ui/class-names';

export interface CrystalChipProps {
  amount: number;
  /** balance: spendable crystals; pending: on the way, visible but not spendable until confirmed. */
  variant?: 'balance' | 'pending';
  /** lg: the balance at the top of the Shop. */
  size?: 'md' | 'lg';
  className?: string;
}

/**
 * Crystals (docs/design-system/components/CrystalChip), the same as the mobile: the crystal icon in
 * gold and the amount in gold-ink, bold; read as "15 cristais". On the way: dashed gold border on
 * gold-surface ("+20 a caminho").
 */
export function CrystalChip({ amount, variant = 'balance', size = 'md', className }: CrystalChipProps) {
  const pending = variant === 'pending';
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-pill font-bold text-gold-ink',
        pending ? 'border-thick border-dashed border-gold bg-gold-surface' : 'border-thin border-line bg-surface-card',
        size === 'lg' ? 'min-h-tap-target px-4 text-body-lg' : 'px-3 py-2 text-label',
        className,
      )}
    >
      <Icon name="crystal" className={cx('shrink-0 text-gold', size === 'lg' ? 'size-icon-md' : 'size-icon-sm')} />
      <span aria-hidden="true">{pending ? messages.ui.crystalsPending(amount) : amount}</span>
      <span className="sr-only">{pending ? messages.ui.crystalsPendingLabel(amount) : messages.ui.crystals(amount)}</span>
    </span>
  );
}
