import { messages } from '@/messages/pt-BR';
import type { AuthMessageCode } from '../form-state';
import { errorClass } from './form-styles';

interface FieldErrorsProps {
  id: string;
  codes: readonly AuthMessageCode[] | undefined;
}

/** Messages under a field. The input points to this id with aria-describedby. */
export function FieldErrors({ id, codes }: FieldErrorsProps) {
  if (!codes?.length) return null;
  return (
    <ul id={id} className={errorClass}>
      {codes.map((code) => (
        <li key={code}>{messages.auth.errors[code]}</li>
      ))}
    </ul>
  );
}

/** Joins the ids that exist, for aria-describedby. */
export function describedBy(...ids: (string | false | undefined)[]): string | undefined {
  const present = ids.filter(Boolean);
  return present.length ? present.join(' ') : undefined;
}
