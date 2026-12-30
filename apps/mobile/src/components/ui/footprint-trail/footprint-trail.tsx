import type { SkillResult } from '@hackathon/core';
import { MARK_ICONS } from '@hackathon/icons';
import type { ColorName } from '@hackathon/tokens';
import { View } from 'react-native';

import { Icon } from '@/components/icons';
import { useTheme } from '@/theme/theme-provider';

/** Each mark's look (Design System, FootprintTrail): color and icon together, never color alone. */
const LOOKS: Record<Exclude<SkillResult, 'not_done'>, { background: ColorName; ring: ColorName; ink: ColorName }> = {
  independent: { background: 'forest', ring: 'forest', ink: 'on-forest' },
  reminded: { background: 'gold-surface', ring: 'gold', ink: 'gold-ink' },
  helped: { background: 'dusk-surface', ring: 'dusk', ink: 'dusk-ink' },
};

export type FootprintProps = {
  result: SkillResult;
  /** A secondary skill's footprint: drawn smaller. */
  half?: boolean;
  /** For TalkBack, when the footprint is read on its own; without it, the trail or the row says it. */
  label?: string;
  testID?: string;
};

/**
 * One footprint: the foot on forest (alone), the bell on gold (with a reminder), the hand on dusk
 * (with help). Not done is an empty outline in line-strong: neutral, never a color of failure. A
 * half footprint is status-mark (30) instead of icon-lg (40), with the small icon.
 */
export function Footprint({ result, half = false, label, testID }: FootprintProps) {
  const theme = useTheme();
  const side = theme.size[half ? 'status-mark' : 'icon-lg'];
  const accessibility = label
    ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label }
    : { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };
  const shape = { width: side, height: side, borderRadius: theme.radius['radius-pill'], alignItems: 'center', justifyContent: 'center' } as const;
  if (result === 'not_done') {
    return (
      <View
        {...accessibility}
        testID={testID}
        style={[shape, { borderWidth: theme.borderWidth['border-thick'], borderColor: theme.colors['line-strong'] }]}
      />
    );
  }
  const look = LOOKS[result];
  return (
    <View
      {...accessibility}
      testID={testID}
      style={[shape, { backgroundColor: theme.colors[look.background], borderWidth: theme.borderWidth['border-thick'], borderColor: theme.colors[look.ring] }]}
    >
      <Icon name={MARK_ICONS[result]} size={half ? 'icon-sm' : 'icon-md'} color={look.ink} />
    </View>
  );
}

export type FootprintTrailProps = {
  /** Oldest first: drawn left to right. */
  footprints: readonly { id: string; result: SkillResult; weight: number }[];
  /** The trail read as one ("Últimas 5: 3 sozinho, 1 com lembrete, 1 não feita"). */
  label: string;
  testID?: string;
};

/** The trail of a skill's latest footprints on surface-sunken, read by TalkBack as one summary. */
export function FootprintTrail({ footprints, label, testID }: FootprintTrailProps) {
  const theme = useTheme();
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={label}
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: theme.spacing['space-2'],
        padding: theme.spacing['space-2'],
        minHeight: theme.size['tap-target'],
        borderRadius: theme.radius['radius-pill'],
        backgroundColor: theme.colors['surface-sunken'],
      }}
    >
      {footprints.map((footprint) => (
        <Footprint key={footprint.id} testID={`footprint-${footprint.id}`} result={footprint.result} half={footprint.weight < 1} />
      ))}
    </View>
  );
}
