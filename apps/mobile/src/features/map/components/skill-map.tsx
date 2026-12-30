import { placeOnMap, regionFog, SKILL_LEVELS, type ChildMode, type DayPeriod, type RegionFog as Fog, type SkillProgressEntry } from '@hackathon/core';
import { skillIconName } from '@hackathon/icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Text } from '@/components/ui/text';
import { RegionFog } from '@/features/map/components/region-fog';
import { useMapImage } from '@/features/map/hooks/use-map-image';
import { boxLeft, FOG_HEIGHT, MAP_ASPECT_RATIO, MAP_SLOTS, REGION_WIDTH, type MapSlot } from '@/features/map/lib/map-layout';
import { SkillSteps } from '@/features/progress/components/skill-steps';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.map;

export interface MapRegion {
  skill: SkillProgressEntry;
  slot: MapSlot;
  fog: Fog;
}

/** The skills on the map's slots (at most 8) with their fog, top to bottom; the rest is left for the list. */
export function mapRegions(skills: readonly SkillProgressEntry[]): { regions: MapRegion[]; left: SkillProgressEntry[] } {
  const { placed, left } = placeOnMap(skills, MAP_SLOTS);
  const regions = placed
    .map(({ skill, slot }) => ({ skill, slot, fog: regionFog(skill.level, skill.levelDropped) }))
    .sort((a, b) => a.slot.y - b.slot.y);
  return { regions, left };
}

/** What TalkBack reads for a region: "Organização, com lembrete, névoa parcial" (the atlas: the level). */
export function regionLabel(region: MapRegion, mode: ChildMode): string {
  const level = messages.progress.levels[region.skill.level];
  if (mode === 'teen') return text.atlasLabel(region.skill.name, level, SKILL_LEVELS.indexOf(region.skill.level) + 1, region.skill.levelDropped);
  return text.regionLabel(region.skill.name, level, text.fog[region.fog]);
}

/** A fraction as a percentage of the map, to a tenth (no float tails such as 58.00000000000001%). */
const percent = (fraction: number) => `${Math.round(fraction * 1000) / 10}%` as const;

type RegionProps = {
  region: MapRegion;
  mode: ChildMode;
  night: boolean;
  revealing: boolean;
  onRevealed: (skillId: string) => void;
};

/** One region: its fog (the child's map) or its level marker (the atlas), the name and a big button. */
function Region({ region, mode, night, revealing, onRevealed }: RegionProps) {
  const theme = useTheme();
  const { skill, slot } = region;
  const atlas = mode === 'teen';
  // The atlas has level markers instead of the dense and partial fog; the light fog of a drop stays.
  const fog = atlas && region.fog !== 'light' ? 'none' : region.fog;
  return (
    <View
      testID={`region-box-${skill.skillId}`}
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: percent(boxLeft(slot.x, REGION_WIDTH)),
        width: percent(REGION_WIDTH),
        top: percent(slot.y - FOG_HEIGHT / 2),
        height: percent(FOG_HEIGHT),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <RegionFog
        id={skill.skillId}
        fog={fog}
        night={night}
        revealing={revealing && !atlas}
        onRevealed={() => onRevealed(skill.skillId)}
      />
      <Pressable
        testID={`region-${skill.skillId}`}
        accessibilityRole="button"
        accessibilityLabel={regionLabel(region, mode)}
        accessibilityHint={text.regionHint}
        onPress={() => router.push({ pathname: '/progress/[skillId]', params: { skillId: skill.skillId } })}
        style={({ pressed }) => ({
          minHeight: theme.size['tap-target-lg'],
          maxWidth: '100%',
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing['space-2'],
          paddingHorizontal: theme.spacing['space-3'],
          paddingVertical: theme.spacing['space-2'],
          borderRadius: theme.radius['radius-pill'],
          borderWidth: theme.borderWidth['border-thick'],
          borderColor: theme.colors[region.fog === 'none' ? 'forest' : 'line-strong'],
          backgroundColor: theme.colors[pressed ? 'surface-sunken' : 'surface-card'],
          transform: [{ translateY: pressed ? theme.borderWidth['border-thin'] : 0 }],
        })}
      >
        <Icon name={skillIconName(skill.icon)} size="icon-md" color={region.fog === 'none' ? 'forest' : 'ink'} />
        <View style={{ flexShrink: 1, gap: theme.spacing['space-1'] }}>
          <Text variant="label" bold numberOfLines={2}>
            {skill.name}
          </Text>
          {atlas ? <SkillSteps step={SKILL_LEVELS.indexOf(skill.level) + 1} testID={`marker-${skill.skillId}`} /> : null}
        </View>
      </Pressable>
    </View>
  );
}

export type SkillMapProps = {
  mode: ChildMode;
  period: DayPeriod;
  regions: MapRegion[];
  /** The regions whose reveal plays now (once). */
  revealing?: ReadonlySet<string>;
  onRevealed?: (skillId: string) => void;
  /** The map was drawn (the image is on the screen): ends the tab's time mark. */
  onShown?: () => void;
};

/**
 * The map (B5-3): the illustration of the mode and the period (an image, ADR-008) and, on top, each
 * region's fog, name and button. Read by TalkBack as a list of regions, top to bottom; the image
 * itself is decorative. Before the image is ready, a sunken space of the same size (no jump).
 */
export function SkillMap({ mode, period, regions, revealing = new Set(), onRevealed = () => {}, onShown }: SkillMapProps) {
  const theme = useTheme();
  const { shown, failed } = useMapImage(mode, period);
  return (
    <View
      testID="skill-map"
      accessibilityRole="list"
      accessibilityLabel={text.regionsLabel(mode, regions.length)}
      style={{
        width: '100%',
        aspectRatio: MAP_ASPECT_RATIO,
        overflow: 'hidden',
        borderRadius: theme.radius['radius-lg'],
        backgroundColor: theme.colors['surface-sunken'],
      }}
    >
      {shown ? (
        <Image
          testID={`map-image-${shown.key}`}
          source={shown.image}
          accessible={false}
          contentFit="cover"
          transition={0}
          onDisplay={onShown}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        />
      ) : null}
      {failed && !shown ? (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: theme.spacing['space-4'] }}>
          <Text variant="caption" color="ink-muted">
            {text.loadError}
          </Text>
        </View>
      ) : null}
      {regions.map((region) => (
        <Region
          key={region.skill.skillId}
          region={region}
          mode={mode}
          night={period === 'night'}
          revealing={revealing.has(region.skill.skillId)}
          onRevealed={onRevealed}
        />
      ))}
    </View>
  );
}
