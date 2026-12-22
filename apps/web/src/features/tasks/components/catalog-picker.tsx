'use client';

import type { ChildMember, Skill } from '@hackathon/core';
import { createElement, useEffect, useRef, useState } from 'react';
import { InfoIcon, ListIcon } from '@/components/icons';
import { focusRing } from '@/components/interactive-styles';
import { Button } from '@/components/ui/button';
import { cx } from '@/components/ui/class-names';
import { EmptyState } from '@/components/ui/empty-state';
import { Heading } from '@/components/ui/heading';
import { TextField } from '@/components/ui/text-field';
import { CrystalIcon } from '@/features/tasks/components/task-icons';
import { catalogFor, catalogSteps, catalogTitle, groupBySkill, searchCatalog } from '@/features/tasks/catalog/catalog';
import type { CatalogItem } from '@/features/tasks/catalog/catalog-items';
import { TASK_ICONS } from '@/features/tasks/lib/task-icon';
import { messages } from '@/messages/pt-BR';

const text = messages.taskCatalog;

/** A heading that takes the focus when it appears after the person moved to this step. */
export function StepHeading({ id, children, focus }: { id: string; children: string; focus: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  return (
    <Heading ref={ref} id={id} level={2} tabIndex={-1} className="font-display text-title-md outline-none">
      {children}
    </Heading>
  );
}

export interface CatalogPickerProps {
  child: ChildMember;
  /** The skills of the child's mode: the groups take their names. */
  skills: readonly Skill[];
  /** Why the list came back (another child's mode), if it did. */
  notice: string | null;
  focusOnShow: boolean;
  onPick: (item: CatalogItem) => void;
  onScratch: () => void;
}

/** The catalog of the child's mode, grouped by skill, with a search by title. */
export function CatalogPicker({ child, skills, notice, focusOnShow, onPick, onScratch }: CatalogPickerProps) {
  const [query, setQuery] = useState('');
  const items = searchCatalog(catalogFor(child.mode), query);
  const groups = groupBySkill(items);
  const nameOf = (key: string) => skills.find((skill) => skill.isDefault && skill.key === key)?.name ?? key;

  return (
    <section aria-labelledby="catalog-title" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <StepHeading id="catalog-title" focus={focusOnShow}>{text.catalogTitle(child.displayName)}</StepHeading>
        <p className="text-body text-ink-muted">{text.catalogDescription(messages.childModes[child.mode].label.toLocaleLowerCase('pt-BR'))}</p>
      </div>
      {notice ? (
        <p role="status" className="flex items-start gap-2 rounded-md bg-gold-surface p-4 text-body text-gold-ink">
          <InfoIcon className="size-icon-md shrink-0" />
          {notice}
        </p>
      ) : null}
      <div className="flex flex-wrap items-end gap-4">
        <TextField
          label={text.search}
          hint={text.searchHint}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          autoComplete="off"
          className="min-w-0 flex-1"
        />
        <Button type="button" variant="secondary" onClick={onScratch}>
          {text.fromScratch}
        </Button>
      </div>
      {/* Says how many are left while the person types; quiet before that. */}
      <p className="sr-only" aria-live="polite">
        {query.trim() ? text.results(items.length) : ''}
      </p>
      {groups.length === 0 ? (
        <EmptyState
          icon={<ListIcon />}
          headingLevel={3}
          title={text.noResultsTitle}
          description={text.noResultsDescription}
          action={
            <Button type="button" variant="secondary" onClick={onScratch}>
              {text.fromScratch}
            </Button>
          }
        />
      ) : (
        groups.map((group) => (
          <section key={group.skillKey} aria-labelledby={`catalog-group-${group.skillKey}`} className="flex flex-col gap-2">
            <Heading id={`catalog-group-${group.skillKey}`} level={3} className="text-label text-ink">
              {nameOf(group.skillKey)}
            </Heading>
            <ul className="grid gap-2 sm:grid-cols-2">
              {group.items.map((item) => (
                <li key={item.key} className="flex">
                  <CatalogItemButton item={item} onPick={onPick} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </section>
  );
}

function CatalogItemButton({ item, onPick }: { item: CatalogItem; onPick: (item: CatalogItem) => void }) {
  const title = catalogTitle(item);
  return (
    <button
      type="button"
      onClick={() => onPick(item)}
      className={cx(
        'flex min-h-tap-target flex-1 items-start gap-3 rounded-md bg-surface-card p-4 text-left surface-edge',
        'transition duration-fast reduced-motion:transition-none hover:bg-surface-sunken',
        focusRing,
      )}
    >
      {createElement(TASK_ICONS[item.icon], { className: 'size-icon-md shrink-0 text-primary-ink' })}
      {/* Plain blocks with a space between them: the name reads "Título 3 etapas, 10 cristais", never glued. */}
      <span className="block min-w-0">
        <span className="block text-label text-ink">{title}</span>{' '}
        <span className="mt-1 block text-caption text-ink-muted">
          {text.steps(catalogSteps(item).length)},{' '}
          <CrystalIcon className="inline size-icon-sm align-text-bottom text-dusk-ink" /> {text.crystals(item.crystals)}
        </span>
      </span>
    </button>
  );
}
