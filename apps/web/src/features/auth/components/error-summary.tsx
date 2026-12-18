import { messages } from '@/messages/pt-BR';
import type { AuthMessageCode } from '../form-state';
import { linkClass } from '@/components/interactive-styles';
import { errorClass } from './form-styles';

export interface SummaryItem {
  code: AuthMessageCode;
  /** Id of the field to jump to. Missing for errors of the whole form. */
  fieldId?: string;
}

/** Announced by screen readers as soon as it appears (role="alert"). */
export function ErrorSummary({ items }: { items: SummaryItem[] }) {
  if (items.length === 0) return null;
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-md border border-error bg-error-surface p-4">
      <p className="text-label text-ink">{messages.auth.errorSummaryTitle}</p>
      <ul className={errorClass}>
        {items.map(({ code, fieldId }) => (
          <li key={`${fieldId ?? 'form'}-${code}`}>
            {fieldId ? (
              <a href={`#${fieldId}`} className={linkClass}>
                {messages.auth.errors[code]}
              </a>
            ) : (
              messages.auth.errors[code]
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
