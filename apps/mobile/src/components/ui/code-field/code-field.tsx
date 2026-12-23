import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Text, useTextStyle } from '@/components/ui/text';
import { FieldErrors, FieldLabel, errorList, fieldHint, type FieldErrorValue } from '@/components/ui/text-field';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

export const CODE_LENGTH = 6;

/** Keeps only the digits, up to the code length: a pasted "123 456" or "123-456" becomes "123456". */
export function normalizeCode(text: string, length = CODE_LENGTH): string {
  return text.replace(/\D/g, '').slice(0, length);
}

export type CodeFieldProps = {
  label: string;
  value: string;
  onChangeCode: (code: string) => void;
  /** Called once the code has all its digits (typed, pasted or filled by the system). */
  onComplete?: (code: string) => void;
  error?: FieldErrorValue;
  length?: number;
  autoFocus?: boolean;
  testID?: string;
};

/**
 * Pairing code: one real input (number pad, paste, one-time-code autofill) under the digit boxes.
 * Screen readers find a single field, named by the label, with the typed digits as its value; the
 * boxes are only a drawing.
 */
export function CodeField({
  label,
  value,
  onChangeCode,
  onComplete,
  error,
  length = CODE_LENGTH,
  autoFocus,
  testID,
}: CodeFieldProps) {
  const theme = useTheme();
  const digitStyle = useTextStyle('title-md');
  const [focused, setFocused] = useState(false);
  const errors = errorList(error);
  const invalid = errors.length > 0;
  const current = Math.min(value.length, length - 1);

  return (
    <View style={{ gap: theme.spacing['space-2'] }}>
      <FieldLabel label={label} />
      <View>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: 'row', gap: theme.spacing['space-2'] }}
        >
          {Array.from({ length }, (_, index) => {
            const active = focused && index === current;
            const color = invalid ? 'error' : active ? 'primary' : 'line-strong';
            return (
              <View
                key={index}
                style={{
                  // Shares the width (narrow phones), up to tap-target per box.
                  flex: 1,
                  maxWidth: theme.size['tap-target'],
                  minHeight: theme.size['tap-target-lg'],
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: theme.radius['radius-sm'],
                  borderWidth: theme.borderWidth[active || invalid ? 'border-thick' : 'border-thin'],
                  borderColor: theme.colors[color],
                  backgroundColor: theme.colors['surface-card'],
                }}
              >
                <Text variant="title-md">{value[index] ?? ''}</Text>
              </View>
            );
          })}
        </View>
        <TextInput
          testID={testID}
          value={value}
          onChangeText={(text) => {
            const code = normalizeCode(text, length);
            onChangeCode(code);
            if (code.length === length) onComplete?.(code);
          }}
          autoFocus={autoFocus}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardType="number-pad"
          inputMode="numeric"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          importantForAutofill="yes"
          // No maxLength: a pasted code with spaces or a dash is longer than 6 before it is cleaned.
          caretHidden
          contextMenuHidden={false}
          allowFontScaling
          accessibilityLabel={label}
          accessibilityHint={fieldHint({ errors, hint: messages.ui.codeHint(length) })}
          // Covers the boxes: a tap anywhere on them focuses the input. The text itself is transparent;
          // the boxes draw the digits.
          style={{
            ...digitStyle,
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            color: 'transparent',
            backgroundColor: 'transparent',
          }}
        />
      </View>
      <FieldErrors errors={errors} />
    </View>
  );
}
