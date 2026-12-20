import type { OccurrenceStatus } from '@hackathon/core';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { STATUS_BADGES } from './status-badge-map';

export interface StatusBadgeProps extends Omit<BadgeProps, 'variant' | 'icon' | 'children'> {
  status: OccurrenceStatus;
}

/** Badge of an occurrence status: label, icon and variant from STATUS_BADGES. */
export function StatusBadge({ status, ...rest }: StatusBadgeProps) {
  const { label, icon: Icon, variant } = STATUS_BADGES[status];
  return (
    <Badge {...rest} variant={variant} icon={<Icon className="size-icon-sm" />}>
      {label}
    </Badge>
  );
}
