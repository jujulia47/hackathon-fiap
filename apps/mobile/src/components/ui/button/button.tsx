import type { ColorName } from '@hackathon/tokens';
import { Pressable, View, type PressableProps } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { Spinner } from '@/components/ui/spinner';
import { Text } from '@/components/ui/text';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

export const BUTTON_VARIANTS = ['primary', 'forest', 'secondary', 'ghost', 'help', 'danger'] as const;
export type ButtonVariant = (typeof BUTTON_VARIANTS)[number];

/** md: 48 (tap-target), lg: 56 (the screen's main action on the phone). The web-only sm does not exist here. */
export type ButtonSize = 'md' | 'lg';

type VariantColors = {
  background: ColorName | 'transparent';
  pressedBackground?: ColorName;
  text: ColorName;
  border?: ColorName;
};

// docs/design-system/components/bundle.css (.ma-btn--*). The pressed background is the spec's hover;
// variants without a hover color only move down when pressed. Ghost is the loose link ("Ver a semana",
// "Sair (teste)"): never underlined, as "link solto, sem sublinhado" (docs/design-system/README.md).
export const BUTTON_COLORS: Record<ButtonVariant, VariantColors> = {
  primary: { background: 'primary', pressedBackground: 'primary-ink', text: 'on-primary' },
  forest: { background: 'forest', text: 'on-forest' },
  secondary: { background: 'surface-card', pressedBackground: 'surface-sunken', text: 'ink', border: 'line-strong' },
  ghost: { background: 'transparent', pressedBackground: 'surface-sunken', text: 'primary-ink' },
  help: { background: 'dusk-surface', text: 'dusk-ink', border: 'dusk' },
  danger: { background: 'surface-card', pressedBackground: 'error-surface', text: 'error', border: 'error' },
};

const DISABLED: VariantColors = { background: 'surface-sunken', text: 'ink-muted', border: 'line' };

export type ButtonProps = Omit<PressableProps, 'children' | 'style' | 'disabled' | 'accessibilityRole'> & {
  /** The button's text: a verb ("Começar", "Concluir"). It is also the accessible name. */
  children: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Takes the whole width. */
  block?: boolean;
  /**
   * Where a button that is not block sits in its column: start (default) or center, as under the
   * suggested time or in an ErrorState. The button sets its own alignSelf (so a column that stretches
   * its children does not stretch it), which wins over the parent's alignItems: say center here.
   */
  align?: 'start' | 'center';
  /** Icon before the text; decorative, the text names the button. */
  icon?: IconName;
  disabled?: boolean;
  /** Busy: spinner and the gerund text in place of the label, same size, presses ignored. */
  loading?: boolean;
  /**
   * The gerund shown while loading ("Salvando…"). Give it to every button that can load: its width is
   * then reserved from the start, so the button keeps its size when loading begins.
   */
  loadingText?: string;
  /**
   * A fuller accessible name, when the visible text alone does not say which item (a row of a list):
   * it starts with the visible text ("Confirmar Arrumar a cama de Luísa"). The children otherwise.
   */
  accessibilityLabel?: string;
};

/** Design System button: 6 variants, pressed (moves down 1px), disabled and loading states, 48dp minimum. */
export function Button({
  children,
  variant = 'primary',
  size = 'md',
  block = false,
  align = 'start',
  icon,
  disabled = false,
  loading = false,
  loadingText,
  onPress,
  accessibilityLabel,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const colors = disabled ? DISABLED : BUTTON_COLORS[variant];
  const inactive = disabled || loading;
  const busyText = loadingText ?? messages.ui.loading;
  // Buttons that can load (loadingText given) keep the loading content laid out, hidden, from the start.
  const reserveLoading = loading || loadingText !== undefined;

  // Normal and loading contents share one column: the hidden one keeps its width (height 0), so the
  // button never changes width when it starts loading. The Pressable is one accessible element named
  // by accessibilityLabel, so screen readers never read the hidden text.
  const hidden = { height: 0, opacity: 0, overflow: 'hidden' as const };
  // Both rows centered: the column is as wide as the wider one (often the loading one, with its
  // spinner), and a shorter row left at the start would sit off center ("Parar" next to "Parando…").
  const row = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing['space-2'],
  };

  return (
    <Pressable
      {...rest}
      accessibilityRole="button"
      accessibilityLabel={loading ? busyText : (accessibilityLabel ?? children)}
      accessibilityState={{ disabled, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => {
        const background = pressed && !inactive ? (colors.pressedBackground ?? colors.background) : colors.background;
        return {
          minHeight: size === 'lg' ? theme.size['tap-target-lg'] : theme.size['tap-target'],
          minWidth: theme.size['tap-target'],
          alignSelf: block ? 'stretch' : align === 'center' ? 'center' : 'flex-start',
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: size === 'lg' ? theme.spacing['space-6'] : theme.spacing['space-4'],
          borderRadius: theme.radius['radius-md'],
          borderWidth: theme.borderWidth['border-thin'],
          borderColor: colors.border ? theme.colors[colors.border] : 'transparent',
          backgroundColor: background === 'transparent' ? 'transparent' : theme.colors[background],
          // Pressed: moves down one thin border width (1px), so it never depends on color alone.
          transform: [{ translateY: pressed && !inactive ? theme.borderWidth['border-thin'] : 0 }],
        };
      }}
    >
      <View testID="button-content">
        <View style={[row, loading && hidden]}>
          {icon ? <Icon name={icon} size="icon-md" color={colors.text} /> : null}
          <Text variant="label" color={colors.text}>
            {children}
          </Text>
        </View>
        {reserveLoading ? (
          <View style={[row, !loading && hidden]}>
            {/* The spinner only turns while loading; its place is kept so the width never changes. */}
            {loading ? (
              <Spinner size="icon-md" color={colors.text} />
            ) : (
              <View style={{ width: theme.size['icon-md'] }} />
            )}
            <Text variant="label" color={colors.text}>
              {busyText}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}
