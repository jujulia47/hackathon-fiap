'use client';

import { DEFAULT_RULES_CONFIG, DEFAULT_SKILL_KEY_BY_CATEGORY, type Skill, type TaskCategory, type TaskSkill } from '@hackathon/core';
import { useId } from 'react';
import { Icon } from '@/components/icons';
import { focusRing } from '@/components/interactive-styles';
import { Checkbox } from '@/components/ui/checkbox';
import { cx } from '@/components/ui/class-names';
import { FieldGroup } from '@/components/ui/field-group';
import { RadioGroup } from '@/components/ui/radio-group';
import { messages } from '@/messages/pt-BR';

const text = messages.taskForm;
const MAX = DEFAULT_RULES_CONFIG.taskSkillsMax;

/** The default skill save_task picks for a category, among the skills listed. */
export const defaultSkillOf = (skills: readonly Skill[], category: TaskCategory | null) =>
  category ? skills.find((skill) => skill.isDefault && skill.key === DEFAULT_SKILL_KEY_BY_CATEGORY[category]) : undefined;

/** Checks or unchecks a skill. The first one checked is the primary; removing the primary passes it on. */
export function toggleSkill(chosen: readonly TaskSkill[], skillId: string, checked: boolean): TaskSkill[] {
  if (checked) {
    if (chosen.some((skill) => skill.skillId === skillId)) return [...chosen];
    return [...chosen, { skillId, isPrimary: !chosen.some((skill) => skill.isPrimary) }];
  }
  const rest = chosen.filter((skill) => skill.skillId !== skillId);
  if (rest.length > 0 && !rest.some((skill) => skill.isPrimary)) rest[0] = { ...rest[0]!, isPrimary: true };
  return rest;
}

export interface SkillsSectionProps {
  /** The fieldset of the checkboxes, for the error summary. */
  id: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The skills of the child's mode; undefined while loading. */
  available: Skill[] | undefined;
  loadFailed: boolean;
  category: TaskCategory | null;
  /** Null: the category's default skill. */
  value: TaskSkill[] | null;
  onChange: (skills: TaskSkill[]) => void;
  error?: string;
}

/**
 * Collapsed by default: the category picks the skill ("Organização, pela categoria"). Opened, the
 * guardian checks up to the maximum and picks the primary one among the checked.
 */
export function SkillsSection({ id, open, onOpenChange, available, loadFailed, category, value, onChange, error }: SkillsSectionProps) {
  const panelId = useId();
  const byCategory = available ? defaultSkillOf(available, category) : undefined;
  const nameOf = (skillId: string) => available?.find((skill) => skill.id === skillId)?.name ?? '';

  let summary: string;
  if (value && value.length > 0) {
    const primary = value.find((skill) => skill.isPrimary) ?? value[0]!;
    summary = text.skillsChosen(nameOf(primary.skillId), value.length - 1);
  } else if (byCategory) {
    summary = text.skillsByCategory(byCategory.name);
  } else {
    summary = category ? text.skillsLoading : text.skillsChooseCategory;
  }

  // Opening starts from what the category picks, so nothing changes until the guardian does.
  const toggleOpen = () => {
    if (error) return;
    if (!open && value === null && byCategory) onChange([{ skillId: byCategory.id, isPrimary: true }]);
    onOpenChange(!open);
  };

  // With an error inside, the panel stays open: the checkboxes and the message never hide behind it.
  const expanded = open || Boolean(error);

  const chosen = value ?? [];
  const primary = chosen.find((skill) => skill.isPrimary)?.skillId ?? null;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-ink">{loadFailed ? text.skillsLoadError : summary}</p>
      <button
        type="button"
        aria-expanded={expanded}
        // It cannot close over an error: aria-disabled keeps it focusable and says so.
        aria-disabled={error ? true : undefined}
        aria-controls={panelId}
        onClick={toggleOpen}
        className={cx('flex min-h-tap-target items-center gap-2 self-start rounded-sm text-label text-primary-ink', focusRing)}
      >
        <Icon name="chevron-down" className={cx('size-icon-md transition duration-fast reduced-motion:transition-none', expanded && 'rotate-180')} />
        {text.skillsToggle}
      </button>
      <div id={panelId} hidden={!expanded} className="flex flex-col gap-6">
        {available ? (
          <>
            <FieldGroup id={id} legend={text.skillsLegend(MAX)} error={error}>
              {available.map((skill) => {
                const checked = chosen.some((item) => item.skillId === skill.id);
                return (
                  <Checkbox
                    key={skill.id}
                    label={skill.name}
                    description={skill.description}
                    checked={checked}
                    // At the maximum, the unchecked ones wait until one is unchecked.
                    disabled={!checked && chosen.length >= MAX}
                    onChange={(event) => onChange(toggleSkill(chosen, skill.id, event.target.checked))}
                  />
                );
              })}
            </FieldGroup>
            {chosen.length > 1 ? (
              <RadioGroup
                legend={text.primarySkill}
                hint={text.primaryHint}
                name="task-primary-skill"
                value={primary}
                onChange={(skillId) => onChange(chosen.map((skill) => ({ ...skill, isPrimary: skill.skillId === skillId })))}
                options={chosen.map((skill) => ({ value: skill.skillId, label: nameOf(skill.skillId) }))}
              />
            ) : null}
          </>
        ) : (
          <p className="text-body text-ink-muted">{loadFailed ? text.skillsLoadError : text.skillsLoading}</p>
        )}
      </div>
    </div>
  );
}
