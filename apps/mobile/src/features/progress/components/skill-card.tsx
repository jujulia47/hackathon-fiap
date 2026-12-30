import type { ChildMode, SkillProgressEntry } from '@hackathon/core';
import { skillIconName } from '@hackathon/icons';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icons';
import { FootprintTrail } from '@/components/ui/footprint-trail';
import { Text } from '@/components/ui/text';
import { SkillSteps } from '@/features/progress/components/skill-steps';
import { skillProgressText, type SkillProgressText } from '@/features/progress/lib/skill-progress-text';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.progress;

/** The skill's icon on a sunken disc. */
export function SkillIcon({ icon }: { icon: string }) {
  const theme = useTheme();
  return (
    <View
      style={{
        width: theme.size['tap-target'],
        height: theme.size['tap-target'],
        borderRadius: theme.radius['radius-pill'],
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors['surface-sunken'],
      }}
    >
      <Icon name={skillIconName(icon)} size="icon-md" color="ink" />
    </View>
  );
}

/** The level in words and in 3 steps, the trail, and how far to the next level (or the top). */
export function SkillSummary({ words, testID }: { words: SkillProgressText; testID: string }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing['space-3'] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-2'] }}>
        <SkillSteps step={words.step} testID={`${testID}-steps`} />
        <Text variant="body" bold>
          {words.level}
        </Text>
      </View>
      {words.trail.length > 0 ? (
        <FootprintTrail testID={`${testID}-trail`} footprints={words.trail} label={words.trailLabel} />
      ) : null}
      {words.goal ? (
        <Text variant="body" testID={`${testID}-goal`}>
          {words.goal}
        </Text>
      ) : null}
      <Text variant="body" color="ink-muted" testID={`${testID}-next`}>
        {words.next}
      </Text>
      {words.week ? (
        <Text variant="caption" color="ink-muted" testID={`${testID}-week`}>
          {words.week}
        </Text>
      ) : null}
    </View>
  );
}

/** Everything the card says, for TalkBack, in reading order. */
export function skillCardLabel(name: string, words: SkillProgressText, mode: ChildMode): string {
  const trail = words.trail.length > 0 ? words.trailLabel : text.noFootprints[mode];
  return [name, words.stepsLabel, trail, words.goal, words.next, words.week].filter(Boolean).join('. ');
}

/** One skill of "Meu progresso": a tap opens its footprints. */
export function SkillCard({ entry, mode }: { entry: SkillProgressEntry; mode: ChildMode }) {
  const theme = useTheme();
  const words = skillProgressText(entry, mode);
  const testID = `skill-${entry.skillId}`;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={skillCardLabel(entry.name, words, mode)}
      accessibilityHint={text.openSkill(entry.name)}
      onPress={() => router.push({ pathname: '/progress/[skillId]', params: { skillId: entry.skillId } })}
      style={({ pressed }) => ({
        gap: theme.spacing['space-4'],
        padding: theme.spacing['space-4'],
        borderRadius: theme.radius['radius-lg'],
        borderWidth: theme.borderWidth['border-thin'],
        borderColor: theme.colors[theme.ambient.line],
        backgroundColor: theme.colors[pressed ? 'surface-sunken' : 'surface-card'],
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-3'] }}>
        <SkillIcon icon={entry.icon} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="title-lg">{entry.name}</Text>
        </View>
        <Icon name="forward" size="icon-md" color="ink-muted" />
      </View>
      {entry.footprints.length === 0 ? (
        <Text variant="body" color="ink-muted">
          {text.noFootprints[mode]}
        </Text>
      ) : null}
      <SkillSummary words={words} testID={testID} />
    </Pressable>
  );
}
