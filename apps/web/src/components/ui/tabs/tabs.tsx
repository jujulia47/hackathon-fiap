'use client';

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { focusRing } from '@/components/interactive-styles';
import { cx } from '@/components/ui/class-names';

export interface TabItem {
  id: string;
  label: ReactNode;
  panel: ReactNode;
}

export interface TabsProps {
  /** Accessible name of the tab list, such as "Filho" or "Período". */
  label: string;
  items: readonly TabItem[];
  /** Controlled selection. Leave it out and use defaultValue for an uncontrolled tab list. */
  value?: string;
  defaultValue?: string;
  onValueChange?: (id: string) => void;
  className?: string;
}

/**
 * Tabs with automatic activation: arrows move and select (wrapping around), Home and End go to the
 * ends. Only the selected tab is in the Tab order (roving tabindex); its panel follows it.
 */
export function Tabs({ label, items, value, defaultValue, onValueChange, className }: TabsProps) {
  const baseId = useId();
  const [ownValue, setOwnValue] = useState(defaultValue ?? items[0]?.id);
  const selected = value ?? ownValue;
  const tabRefs = useRef(new Map<string, HTMLButtonElement>());
  const tabId = (id: string) => `${baseId}-tab-${id}`;
  const panelId = (id: string) => `${baseId}-panel-${id}`;

  const select = (id: string, focus = false) => {
    setOwnValue(id);
    if (id !== selected) onValueChange?.(id);
    if (focus) tabRefs.current.get(id)?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = items.findIndex((item) => item.id === selected);
    const last = items.length - 1;
    const target = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];
    const item = target === undefined ? undefined : items[target];
    if (!item) return;
    event.preventDefault();
    select(item.id, true);
  };

  return (
    <div className={cx('flex flex-col gap-4', className)}>
      {/* Selected tab: surface-card on the surface-sunken list, plus a primary bar, not color alone. */}
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={handleKeyDown}
        className="flex flex-wrap gap-1 self-start rounded-md bg-surface-sunken p-1 surface-edge"
      >
        {items.map((item) => {
          const isSelected = item.id === selected;
          return (
            <button
              key={item.id}
              ref={(element) => {
                if (element) tabRefs.current.set(item.id, element);
                else tabRefs.current.delete(item.id);
              }}
              type="button"
              role="tab"
              id={tabId(item.id)}
              aria-selected={isSelected}
              aria-controls={panelId(item.id)}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => select(item.id)}
              className={cx(
                'relative min-h-tap-target rounded-sm px-4 text-label',
                isSelected
                  ? 'bg-surface-card text-ink after:absolute after:inset-x-3 after:bottom-1 after:h-border-thick after:rounded-pill after:bg-primary'
                  : 'text-ink-muted hover:text-ink',
                focusRing,
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      {items.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          id={panelId(item.id)}
          aria-labelledby={tabId(item.id)}
          hidden={item.id !== selected}
          tabIndex={0}
          className={cx('rounded-md', focusRing)}
        >
          {item.panel}
        </div>
      ))}
    </div>
  );
}
