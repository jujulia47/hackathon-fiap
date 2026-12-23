import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { Text, useTextStyle } from '@/components/ui/text';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

import { FieldErrors, FieldLabel, FieldSuccess, errorList, fieldHint, type FieldErrorValue } from './field-parts';

export type TextFieldProps = Omit<
  TextInputProps,
  'style' | 'editable' | 'accessibilityLabel' | 'accessibilityHint' | 'allowFontScaling' | 'maxFontSizeMultiplier'
> & {
  /** Visible label above the field (never only a placeholder); also its accessible name. */
  label: string;
  hint?: string;
  error?: FieldErrorValue;
  /** Shown only when it helps, such as a valid family code. */
  success?: string;
  optional?: boolean;
  disabled?: boolean;
};

/**
 * Text field: label above, hint, and an error (2px error border, alert icon and text) or a success
 * message below. Focus shows a 2px focus border. Text scales and changes font with the theme.
 */
export function TextField({
  label,
  hint,
  error,
  success,
  optional = false,
  disabled = false,
  multiline,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const theme = useTheme();
  const textStyle = useTextStyle('body');
  const [focused, setFocused] = useState(false);
  const errors = errorList(error);
  const invalid = errors.length > 0;

  const borderColor = disabled ? 'line' : invalid ? 'error' : focused ? 'focus' : 'line-strong';
  const thick = !disabled && (invalid || focused);

  return (
    <View style={{ gap: theme.spacing['space-2'] }}>
      <FieldLabel label={label} optional={optional} />
      {hint ? (
        <Text variant="caption" color="ink-muted">
          {hint}
        </Text>
      ) : null}
      <TextInput
        {...rest}
        multiline={multiline}
        editable={!disabled}
        allowFontScaling
        accessibilityLabel={optional ? `${label} ${messages.ui.optional}` : label}
        accessibilityHint={fieldHint({ errors, success, hint })}
        accessibilityState={{ disabled }}
        placeholderTextColor={theme.colors['ink-muted']}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={{
          ...textStyle,
          color: theme.colors[disabled ? 'ink-muted' : 'ink'],
          minHeight: multiline ? theme.size['tap-target'] * 2 : theme.size['tap-target'],
          paddingHorizontal: theme.spacing['space-3'],
          paddingVertical: theme.spacing['space-2'],
          textAlignVertical: multiline ? 'top' : 'center',
          borderRadius: theme.radius['radius-sm'],
          // A thick border on error and focus; the thin one otherwise. The padding makes up the
          // difference, so the text does not move.
          borderWidth: theme.borderWidth[thick ? 'border-thick' : 'border-thin'],
          margin: thick ? 0 : theme.borderWidth['border-thick'] - theme.borderWidth['border-thin'],
          borderColor: theme.colors[borderColor],
          backgroundColor: theme.colors[disabled ? 'surface-sunken' : 'surface-card'],
        }}
      />
      <FieldErrors errors={errors} />
      {invalid ? null : <FieldSuccess message={success} />}
    </View>
  );
}
