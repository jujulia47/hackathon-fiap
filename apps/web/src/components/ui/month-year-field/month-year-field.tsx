'use client';

import { useId, type ComponentProps, type ReactNode } from 'react';
import { messages } from '@/messages/pt-BR';
import { cx } from '@/components/ui/class-names';
import { FieldError, FieldHint, describedBy, errorList, fieldIds, type FieldErrorValue } from '@/components/ui/field';
import { Select } from '@/components/ui/select';

export interface MonthYear {
  /** 1 to 12; null while not chosen. */
  month: number | null;
  year: number | null;
}

export interface MonthYearFieldProps extends Omit<ComponentProps<'fieldset'>, 'children' | 'onChange' | 'defaultValue'> {
  legend: string;
  value: MonthYear;
  onChange: (value: MonthYear) => void;
  /** Years offered, from the most recent (first in the list) to the oldest. */
  fromYear: number;
  toYear: number;
  hint?: ReactNode;
  /** Error of the date as a whole (for example, "no futuro"); both selects are marked invalid. */
  error?: FieldErrorValue;
}

/** Ids of the two selects, from the group's id: the error summary links to the month. */
export const monthYearIds = (id: string) => ({ month: `${id}-month`, year: `${id}-year` });

/** Month and year in two native selects, inside a fieldset whose legend names the date. */
export function MonthYearField({
  id: idProp,
  legend,
  value,
  onChange,
  fromYear,
  toYear,
  hint,
  error,
  className,
  ...rest
}: MonthYearFieldProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const ids = fieldIds(id);
  const controls = monthYearIds(id);
  const errors = errorList(error);
  const invalid = errors.length > 0;
  const text = messages.ui;
  const first = Math.max(fromYear, toYear);
  const last = Math.min(fromYear, toYear);
  const years = Array.from({ length: first - last + 1 }, (_, index) => first - index);
  const toNumber = (raw: string) => (raw === '' ? null : Number(raw));

  return (
    <fieldset
      {...rest}
      id={id}
      aria-describedby={describedBy(hint ? ids.hint : undefined, invalid && ids.error, rest['aria-describedby'])}
      className={cx('flex min-w-0 flex-col gap-2', className)}
    >
      <legend className="mb-2 text-label text-ink">{legend}</legend>
      {hint ? <FieldHint id={ids.hint}>{hint}</FieldHint> : null}
      {/* The selects get the error border; the message goes right below them, as in every group. */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          id={controls.month}
          label={text.month}
          placeholder={text.chooseMonth}
          invalid={invalid}
          value={value.month === null ? '' : String(value.month)}
          onChange={(event) => onChange({ ...value, month: toNumber(event.target.value) })}
        >
          {text.monthNames.map((monthName, index) => (
            <option key={monthName} value={index + 1}>
              {monthName}
            </option>
          ))}
        </Select>
        <Select
          id={controls.year}
          label={text.year}
          placeholder={text.chooseYear}
          invalid={invalid}
          value={value.year === null ? '' : String(value.year)}
          onChange={(event) => onChange({ ...value, year: toNumber(event.target.value) })}
        >
          {years.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </Select>
      </div>
      <FieldError id={ids.error} messages={errors} />
    </fieldset>
  );
}
