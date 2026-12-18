import type { AuthFormState } from '../form-state';
import type { SummaryItem } from './error-summary';

/** Error summary items in field order, followed by the form error. */
export function summaryItems<Field extends string>(
  state: AuthFormState<Field>,
  fieldIds: Record<Field, string>,
): SummaryItem[] {
  const fields = Object.keys(fieldIds) as Field[];
  const items: SummaryItem[] = fields.flatMap((field) =>
    (state.fieldErrors[field] ?? []).map((code) => ({ code, fieldId: fieldIds[field] })),
  );
  if (state.formError) items.push({ code: state.formError });
  return items;
}
