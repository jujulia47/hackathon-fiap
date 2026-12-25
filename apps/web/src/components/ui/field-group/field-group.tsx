import { useId, type ComponentProps, type ReactNode } from 'react';
import { cx } from '@/components/ui/class-names';
import { FieldError, FieldHint, describedBy, errorList, fieldIds, LabelText, type FieldErrorValue } from '@/components/ui/field';

export interface FieldGroupProps extends Omit<ComponentProps<'fieldset'>, 'children'> {
  /** Name of the group, read before each option inside it. */
  legend: string;
  /** Adds "(opcional)" to the label. A required field has no mark. */
  optional?: boolean;
  hint?: ReactNode;
  /** Error of the group as a whole (for example, "Escolha pelo menos um dia"). */
  error?: FieldErrorValue;
  /** horizontal wraps the options in a row (days of the week); vertical stacks them. */
  orientation?: 'vertical' | 'horizontal';
  children: ReactNode;
}

/** fieldset + legend that groups related options, such as checkboxes or switches. */
export function FieldGroup({
  id: idProp,
  legend,
  optional = false,
  hint,
  error,
  orientation = 'vertical',
  className,
  children,
  ...rest
}: FieldGroupProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const ids = fieldIds(id);
  const errors = errorList(error);

  return (
    <fieldset
      {...rest}
      id={id}
      // fieldset has no aria-invalid (role group): the error is linked as a description.
      aria-describedby={describedBy(hint ? ids.hint : undefined, errors.length > 0 && ids.error, rest['aria-describedby'])}
      className={cx('flex min-w-0 flex-col gap-2', className)}
    >
      <legend className="mb-2 text-label text-ink">
        <LabelText optional={optional}>{legend}</LabelText>
      </legend>
      {hint ? <FieldHint id={ids.hint}>{hint}</FieldHint> : null}
      {/* With an error, the controls stay on screen inside a 2px error border, the message right below. */}
      <div
        className={cx(
          orientation === 'horizontal' ? 'flex flex-wrap gap-x-4' : 'flex flex-col',
          errors.length > 0 && 'rounded-md border-thick border-error p-2',
        )}
      >
        {children}
      </div>
      <FieldError id={ids.error} messages={errors} />
    </fieldset>
  );
}
