import { messages } from '@/messages/pt-BR';
import { ErrorSummary as SharedErrorSummary } from '@/components/ui/error-summary';
import type { AuthMessageCode } from '../form-state';

export interface SummaryItem {
  code: AuthMessageCode;
  /** Id of the field to jump to. Missing for errors of the whole form. */
  fieldId?: string;
}

/** The shared error summary with the auth messages. */
export function ErrorSummary({ items }: { items: SummaryItem[] }) {
  return (
    <SharedErrorSummary
      title={messages.auth.errorSummaryTitle}
      items={items.map(({ code, fieldId }) => ({ message: messages.auth.errors[code], fieldId }))}
    />
  );
}
