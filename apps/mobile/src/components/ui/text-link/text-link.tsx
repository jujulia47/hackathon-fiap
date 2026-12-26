import { Pressable, type PressableProps } from 'react-native';

import { Text, type TextVariant } from '@/components/ui/text';
import { useTheme } from '@/theme/theme-provider';

export type TextLinkProps = Omit<PressableProps, 'children' | 'style' | 'accessibilityRole'> & {
  /** The link's text; also its accessible name. */
  children: string;
  /**
   * Inside a sentence (running text): underlined, so it stands out from the words around it by more
   * than color. Place it inside a Text. Without it, the link is a loose action: no underline.
   */
  inline?: boolean;
  /** Text style of the inline link: the sentence's own (default body). A loose link is a label. */
  variant?: TextVariant;
};

/**
 * A text link of the Design System: "link solto, sem sublinhado; link dentro de frase, sublinhado"
 * (docs/design-system/README.md). Loose: primary-ink, a 48dp tap target, surface-sunken while
 * pressed (as the ghost Button), never underlined. Inline: a Text nested in the sentence, underlined.
 * Works inside expo-router's <Link asChild>: the press and the link props reach the Pressable.
 */
export function TextLink({ children, inline = false, variant = 'body', onPress, ...rest }: TextLinkProps) {
  const theme = useTheme();
  if (inline) {
    return (
      <Text
        variant={variant}
        color="primary-ink"
        decoration="underline"
        accessibilityRole="link"
        onPress={onPress ?? undefined}
        testID={rest.testID ?? undefined}
      >
        {children}
      </Text>
    );
  }
  return (
    <Pressable
      {...rest}
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={children}
      style={({ pressed }) => ({
        minHeight: theme.size['tap-target'],
        justifyContent: 'center',
        alignSelf: 'flex-start',
        paddingHorizontal: theme.spacing['space-2'],
        borderRadius: theme.radius['radius-md'],
        backgroundColor: pressed ? theme.colors['surface-sunken'] : 'transparent',
      })}
    >
      <Text variant="label" color="primary-ink">
        {children}
      </Text>
    </Pressable>
  );
}
