import { useId, type ReactNode } from 'react';
import { Icon, type IconName } from '@/components/icons';
import { choiceChip, choiceGroupFrame, choiceName, choiceTick } from '@/components/interactive-styles';
import { cx } from '@/components/ui/class-names';
import { FieldError, FieldHint, describedBy, errorList, fieldIds, type FieldErrorValue } from '@/components/ui/field';

export interface ChoiceTile<Value extends string> {
  value: Value;
  /** Visible name of the option, which is also its accessible name. */
  label: string;
  icon: IconName;
}

export interface ChoiceTilesProps<Value extends string> {
  id: string;
  legend: string;
  name: string;
  options: readonly ChoiceTile<Value>[];
  value: Value | null;
  onChange: (value: Value) => void;
  hint?: ReactNode;
  error?: FieldErrorValue;
}

/**
 * One choice shown as tiles with an icon and a name (the task's icon, the category): native radios
 * in a fieldset, so Tab enters on the chosen tile and the arrow keys move and choose. Drawn as the
 * Design System ChoiceChips (approved: native radios with the chips' look): the chosen tile has a 2px
 * primary border, surface-sunken and a check mark, not color alone.
 * Layout: 2 columns, 3 or 5 as the group widens (measured in em, so it follows the font scale); a
 * name never gets cut. With an error, the tiles stay on screen inside a 2px error border, with the
 * message right below.
 */
export function ChoiceTiles<Value extends string>({ id, legend, name, options, value, onChange, hint, error }: ChoiceTilesProps<Value>) {
  const ids = fieldIds(id);
  const errors = errorList(error);
  const invalid = errors.length > 0;
  const labelPrefix = useId();

  return (
    <fieldset
      id={id}
      role="radiogroup"
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy(hint ? ids.hint : undefined, invalid && ids.error)}
      className="flex min-w-0 flex-col gap-2"
    >
      <legend className="mb-2 text-label text-ink">{legend}</legend>
      {hint ? <FieldHint id={ids.hint}>{hint}</FieldHint> : null}
      <div className={choiceGroupFrame(invalid)}>
        <div className="grid grid-cols-2 gap-2 choices-wide:grid-cols-3 choices-wider:grid-cols-5">
          {options.map((option) => {
            const labelId = `${labelPrefix}-${option.value}`;
            return (
              <label
                key={option.value}
                className={cx(choiceChip, 'flex-wrap rounded-md px-3 py-2')}
              >
                <input
                  type="radio"
                  name={name}
                  value={option.value}
                  checked={value === option.value}
                  onChange={() => onChange(option.value)}
                  aria-labelledby={labelId}
                  className="sr-only"
                />
                <Icon name={option.icon} className="size-icon-md shrink-0 text-primary-ink" />
                <span id={labelId} className={choiceName}>
                  {option.label}
                </span>
                <Icon name="check" className={choiceTick} />
              </label>
            );
          })}
        </div>
      </div>
      <FieldError id={ids.error} messages={errors} />
    </fieldset>
  );
}
