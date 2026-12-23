import { View } from 'react-native';

import { Icon } from '@/components/icons';
import { Text } from '@/components/ui/text';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

/** One message, or several (each on its own line). */
export type FieldErrorValue = string | readonly string[];

export function errorList(error: FieldErrorValue | undefined): readonly string[] {
  if (error === undefined) return [];
  return typeof error === 'string' ? (error ? [error] : []) : error;
}

/** Label above the field: label style; "(opcional)" in ink-muted; no asterisk on required fields. */
export function FieldLabel({ label, optional }: { label: string; optional?: boolean }) {
  return (
    <Text variant="label">
      {label}
      {optional ? (
        <Text variant="label" color="ink-muted">
          {' '}
          {messages.ui.optional}
        </Text>
      ) : null}
    </Text>
  );
}

/** Errors under a field: alert icon and text that says how to fix it, never color alone. */
export function FieldErrors({ errors }: { errors: readonly string[] }) {
  const theme = useTheme();
  if (errors.length === 0) return null;
  return (
    <View style={{ gap: theme.spacing['space-1'] }}>
      {errors.map((error) => (
        <View key={error} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-1'] }}>
          <Icon name="alert" size="icon-sm" color="error" />
          <Text variant="caption" bold color="error">
            {error}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Success under a field (only when it helps, as a valid code): check icon and forest text. */
export function FieldSuccess({ message }: { message?: string }) {
  const theme = useTheme();
  if (!message) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-1'] }}>
      <Icon name="check" size="icon-sm" color="forest" />
      <Text variant="caption" bold color="forest">
        {message}
      </Text>
    </View>
  );
}

/**
 * What a screen reader says after the field's name: the error first (with "Erro:"), then the success
 * and the hint. React Native has no aria-describedby, so it goes in accessibilityHint.
 */
export function fieldHint(parts: { errors: readonly string[]; success?: string; hint?: string }): string | undefined {
  const texts = [
    ...parts.errors.map((error) => `${messages.ui.errorPrefix} ${error}`),
    parts.success ? `${messages.ui.successPrefix} ${parts.success}` : undefined,
    parts.hint,
  ].filter(Boolean);
  return texts.length ? texts.join('. ') : undefined;
}
