import type { AuthMessageCode } from '../form-state';
import { describedBy, FieldErrors } from './field-errors';
import { fieldClass, inputClass, labelClass } from './form-styles';

interface TextFieldProps {
  id: string;
  name: string;
  label: string;
  type: 'text' | 'email';
  autoComplete: 'name' | 'email';
  defaultValue?: string;
  errors?: readonly AuthMessageCode[];
}

/** Name and email inputs of the auth forms. */
export function TextField({ id, name, label, type, autoComplete, defaultValue, errors }: TextFieldProps) {
  const errorId = `${id}-errors`;
  const hasErrors = Boolean(errors?.length);
  const isEmail = type === 'email';

  return (
    <div className={fieldClass}>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        autoComplete={autoComplete}
        inputMode={isEmail ? 'email' : undefined}
        autoCapitalize={isEmail ? 'none' : 'words'}
        spellCheck={false}
        defaultValue={defaultValue}
        aria-invalid={hasErrors || undefined}
        aria-describedby={describedBy(hasErrors && errorId)}
        className={inputClass(hasErrors)}
      />
      <FieldErrors id={errorId} codes={errors} />
    </div>
  );
}
