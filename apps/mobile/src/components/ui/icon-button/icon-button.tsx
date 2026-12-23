import type { ColorName } from '@hackathon/tokens';
import { Pressable, type PressableProps } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { Spinner } from '@/components/ui/spinner';
import { useTheme } from '@/theme/theme-provider';

/** secondary: outline (default); ghost: no border, in bars and headers; round: floating actions such as Ouvir. */
export type IconButtonVariant = 'secondary' | 'ghost' | 'round';

export type IconButtonProps = Omit<
  PressableProps,
  'children' | 'style' | 'disabled' | 'accessibilityRole' | 'accessibilityLabel'
> & {
  icon: IconName;
  /** Required: an icon alone needs a name in Portuguese ("Fechar", "Ouvir a tarefa"). */
  accessibilityLabel: string;
  variant?: IconButtonVariant;
  disabled?: boolean;
  loading?: boolean;
};

/** Icon-only button, 48×48. Same states as Button: pressed (moves down 1px), disabled and loading. */
export function IconButton({
  icon,
  accessibilityLabel,
  variant = 'secondary',
  disabled = false,
  loading = false,
  ...rest
}: IconButtonProps) {
  const theme = useTheme();
  const inactive = disabled || loading;
  const outlined = variant !== 'ghost';
  const iconColor: ColorName = disabled ? 'ink-muted' : 'ink';
  const border: ColorName = disabled ? 'line' : 'line-strong';

  return (
    <Pressable
      {...rest}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, busy: loading }}
      disabled={inactive}
      style={({ pressed }) => {
        const active = pressed && !inactive;
        const background: ColorName | null = disabled
          ? 'surface-sunken'
          : active
            ? 'surface-sunken'
            : outlined
              ? 'surface-card'
              : null;
        return {
          width: theme.size['tap-target'],
          height: theme.size['tap-target'],
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: variant === 'round' ? theme.radius['radius-pill'] : theme.radius['radius-md'],
          borderWidth: theme.borderWidth['border-thin'],
          borderColor: outlined ? theme.colors[border] : 'transparent',
          backgroundColor: background ? theme.colors[background] : 'transparent',
          transform: [{ translateY: active ? theme.borderWidth['border-thin'] : 0 }],
        };
      }}
    >
      {loading ? <Spinner size="icon-md" color={iconColor} /> : <Icon name={icon} size="icon-md" color={iconColor} />}
    </Pressable>
  );
}
