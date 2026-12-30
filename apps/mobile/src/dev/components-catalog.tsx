// Components catalog, for development only: every Design System component in its main states, with
// a theme, text size, dyslexia font and reduced motion selector to check them on the phone.
// Loaded only by src/app/(dev)/components.tsx inside if (__DEV__), so it never reaches a production bundle.
import {
  OCCURRENCE_STATUSES,
  TASK_CATEGORIES,
  THEME_PREFERENCES,
  defaultPreferences,
  FONT_SCALE_LEVELS,
  DAY_PERIODS,
  type ChildMode,
  type DayPeriod,
  type OccurrenceStatus,
  type SavedPreferences,
  type SkillProgressEntry,
  type TaskCategory,
} from '@hackathon/core';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ICONS, Icon, type IconName } from '@/components/icons';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Avatar } from '@/components/ui/avatar';
import { BUTTON_VARIANTS, Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CategorySquare } from '@/components/ui/category-square';
import { CodeField } from '@/components/ui/code-field';
import { CrystalChip } from '@/components/ui/crystal-chip';
import { Divider } from '@/components/ui/divider';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { IconButton } from '@/components/ui/icon-button';
import { LoadingState } from '@/components/ui/loading-state';
import { ProgressRing } from '@/components/ui/progress-ring';
import { StatusBadge } from '@/components/ui/status-badge';
import { StatusMark } from '@/components/ui/status-mark';
import { TabBar } from '@/components/ui/tab-bar';
import { TaskCard } from '@/components/ui/task-card';
import { Text } from '@/components/ui/text';
import { TextLink } from '@/components/ui/text-link';
import { TextField } from '@/components/ui/text-field';
import { Toggle } from '@/components/ui/toggle';
import { devHour, setDevHour } from '@/dev/dev-clock';
import { mapRegions, SkillMap } from '@/features/map/components/skill-map';
import { lastMark, MAP_TAB_MARK, subscribeToMarks } from '@/lib/perf/marks';
import { askPermission, scheduleTestReminder } from '@/lib/reminders/notifications';
import { devMessages } from '@/messages/dev.pt-BR';
import { messages } from '@/messages/pt-BR';
import { AppThemeProvider } from '@/theme/app-theme-provider';
import { useTheme } from '@/theme/theme-provider';

const text = devMessages;
const sample = devMessages.sample;

const BUTTON_LABELS = {
  primary: sample.start,
  forest: sample.approve,
  secondary: sample.askReview,
  ghost: sample.seeWeek,
  help: sample.askHelp,
  danger: sample.deleteTask,
} as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing['space-3'] }}>
      <Text variant="title-lg">{title}</Text>
      {children}
    </View>
  );
}

function Row({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.spacing['space-2'] }}>{children}</View>;
}

/** A row of buttons where one option is chosen: the chosen one is primary with a check. */
function Choice<T extends string | number>({
  label,
  options,
  value,
  nameOf,
  onChange,
}: {
  label: string;
  options: readonly T[];
  value: T;
  nameOf: (option: T) => string;
  onChange: (option: T) => void;
}) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing['space-2'] }}>
      <Text variant="label">{label}</Text>
      <Row>
        {options.map((option) => (
          <Button
            key={String(option)}
            variant={option === value ? 'primary' : 'secondary'}
            icon={option === value ? 'check' : undefined}
            onPress={() => onChange(option)}
          >
            {nameOf(option)}
          </Button>
        ))}
      </Row>
    </View>
  );
}

const CLOCK_OPTIONS = ['real', 8, 14, 18, 20] as const;
type ClockOption = (typeof CLOCK_OPTIONS)[number];

/** The development clock: a period of the day without waiting for it (src/dev/dev-clock.ts). */
function ClockChoice() {
  const [hour, setHour] = useState<ClockOption>(() => (devHour() as ClockOption | null) ?? 'real');
  return (
    <>
      <Choice
        label={text.clock}
        options={CLOCK_OPTIONS}
        value={hour}
        nameOf={(option) => text.clockOptions[option]}
        onChange={(option) => {
          setHour(option);
          setDevHour(option === 'real' ? null : option);
        }}
      />
      <Text variant="caption" color="ink-muted">
        {text.clockHint}
      </Text>
    </>
  );
}

const TEST_REMINDER_SECONDS = 10;

/**
 * "Testar lembrete em 10 s": one reminder through the app's channel, to check on the phone that the
 * notifications show (with the app closed too). Asks the permission when it was never asked.
 */
function TestReminder() {
  const [result, setResult] = useState<string | null>(null);
  const copy = text.testReminder;
  const test = async () => {
    if ((await askPermission()) !== 'granted') {
      setResult(copy.denied);
      return;
    }
    await scheduleTestReminder(TEST_REMINDER_SECONDS, copy.title, copy.body);
    setResult(copy.scheduled);
  };
  return (
    <>
      <Button variant="secondary" icon="bell" onPress={() => void test()}>
        {copy.button}
      </Button>
      {result ? (
        <Text variant="caption" color="ink-muted" accessibilityLiveRegion="polite">
          {result}
        </Text>
      ) : null}
    </>
  );
}

const CARD_STATUSES: readonly OccurrenceStatus[] = ['todo', 'in_progress', 'done', 'awaiting_confirmation', 'not_done', 'canceled'];
const CARD_CATEGORIES: Record<(typeof CARD_STATUSES)[number], TaskCategory> = {
  todo: 'school',
  in_progress: 'leisure',
  done: 'self_care',
  awaiting_confirmation: 'home',
  not_done: 'home',
  canceled: 'family',
  paused: 'school',
  in_review: 'school',
};
const CATEGORY_ICONS = { home: 'broom', school: 'backpack', self_care: 'toothbrush', family: 'heart', leisure: 'ball' } as const;
const TABS = [
  { key: 'today', label: messages.tabBar.tabs.today, icon: 'house' },
  { key: 'map', label: messages.tabBar.tabs.map, icon: 'map' },
  { key: 'shop', label: messages.tabBar.tabs.shop, icon: 'gift' },
  { key: 'journal', label: messages.tabBar.tabs.journal, icon: 'journal' },
] as const;

const MAP_MODES = ['child', 'teen'] as const;

/** The map's sample: one skill per fog (dense, partial, light after a drop, revealed). */
const SAMPLE_SKILLS: SkillProgressEntry[] = (
  [
    ['school', 'with_help', false],
    ['time', 'with_reminder', false],
    ['home', 'with_reminder', true],
    ['organization', 'independent', false],
  ] as const
).map(([key, level, levelDropped]) => ({
  skillId: `sample-${key}`,
  key,
  name: text.map.sampleSkills[key],
  icon: key,
  level,
  levelDropped,
  daysPracticed: 0,
  footprints: [],
}));

/**
 * The map in each mode and period (B5-3). Switching periods quickly shows the last one chosen: the
 * map hook drops a load that answers late (ADR-011). Also the last time of the Mapa tab on this phone.
 */
function MapSection() {
  const [mode, setMode] = useState<ChildMode>('child');
  const [period, setPeriod] = useState<DayPeriod>('morning');
  const lastOpen = useSyncExternalStore(subscribeToMarks, () => lastMark(MAP_TAB_MARK));
  return (
    <Section title={text.sections.map}>
      <Choice label={text.map.mode} options={MAP_MODES} value={mode} nameOf={(option) => text.map.modes[option]} onChange={setMode} />
      <Choice label={text.map.period} options={DAY_PERIODS} value={period} nameOf={(option) => text.map.periods[option]} onChange={setPeriod} />
      <Text variant="caption" color="ink-muted">
        {text.map.hint}
      </Text>
      <Text testID="map-last-open" variant="caption" color="ink-muted">
        {text.map.lastOpen(lastOpen)}
      </Text>
      <SkillMap mode={mode} period={period} regions={mapRegions(SAMPLE_SKILLS).regions} />
    </Section>
  );
}

/** The components of the colored layer (26/12/2026), in the current period and theme. */
function ColoredLayer() {
  const theme = useTheme();
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('today');
  const card = (status: OccurrenceStatus, framed: boolean) => (
    <TaskCard
      key={status}
      framed={framed}
      category={CARD_CATEGORIES[status]}
      icon={CATEGORY_ICONS[CARD_CATEGORIES[status]]}
      title={sample.taskTitles[status as keyof typeof sample.taskTitles]}
      time="16h30"
      status={status}
      crystals={10}
      needsConfirmation={status === 'awaiting_confirmation'}
      onPress={() => {}}
    />
  );
  return (
    <>
      <Section title={text.sections.colored}>
        <Row>
          {TASK_CATEGORIES.map((category) => (
            <CategorySquare key={category} category={category} icon={CATEGORY_ICONS[category]} />
          ))}
        </Row>
        <Row>
          {TASK_CATEGORIES.map((category) => (
            <CategorySquare key={category} category={category} icon={CATEGORY_ICONS[category]} size="lg" />
          ))}
        </Row>
        <Row>
          {CARD_STATUSES.map((status) => (
            <StatusMark key={status} status={status} />
          ))}
        </Row>
        {card('todo', true)}
        <View
          style={{
            overflow: 'hidden',
            borderRadius: theme.radius['radius-lg'],
            backgroundColor: theme.colors['surface-card'],
            borderWidth: theme.borderWidth['border-thin'],
            borderColor: theme.colors[theme.ambient.line],
          }}
        >
          {CARD_STATUSES.map((status, index) => (
            <View key={status}>
              {index > 0 ? <Divider /> : null}
              {card(status, false)}
            </View>
          ))}
        </View>
      </Section>
      <Section title={text.sections.progress}>
        <Row>
          <ProgressRing done={0} total={6} valueText={sample.progressCount} />
          <ProgressRing done={2} total={6} valueText={sample.progressCount} />
          <ProgressRing done={6} total={6} valueText={sample.progressCount} />
        </Row>
      </Section>
      <Section title={text.sections.tabBar}>
        <TabBar tabs={TABS} active={tab} onChange={setTab} />
      </Section>
      <MapSection />
    </>
  );
}

function Catalog({ saved, onChange }: { saved: SavedPreferences; onChange: (saved: SavedPreferences) => void }) {
  const theme = useTheme();
  const [code, setCode] = useState('');
  const [sounds, setSounds] = useState(true);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors[theme.ambient.page] }}>
      <ScrollView contentContainerStyle={{ gap: theme.spacing['space-8'], padding: theme.spacing['space-4'] }}>
        <View style={{ gap: theme.spacing['space-2'] }}>
          <Text variant="title-xl">{text.catalogTitle}</Text>
          <Text color="ink-muted">{text.catalogDescription}</Text>
        </View>

        <Card title={text.theme}>
          <ClockChoice />
          <Choice
            label={text.theme}
            options={THEME_PREFERENCES}
            value={saved.theme}
            nameOf={(option) => text.themeNames[option]}
            onChange={(theme) => onChange({ ...saved, theme })}
          />
          <Choice
            label={text.fontScale}
            options={FONT_SCALE_LEVELS}
            value={saved.fontScale}
            nameOf={text.fontScaleLevel}
            onChange={(fontScale) => onChange({ ...saved, fontScale })}
          />
          <Toggle
            label={text.dyslexiaFont}
            value={saved.dyslexiaFont}
            onValueChange={(dyslexiaFont) => onChange({ ...saved, dyslexiaFont })}
          />
          <Toggle
            label={text.reducedMotion}
            value={saved.reducedMotion === true}
            onValueChange={(reducedMotion) => onChange({ ...saved, reducedMotion: reducedMotion || null })}
          />
        </Card>

        <Section title={text.testReminder.section}>
          <TestReminder />
        </Section>

        <ColoredLayer />

        <Section title={text.sections.buttons}>
          {BUTTON_VARIANTS.map((variant) => (
            <Row key={variant}>
              <Button variant={variant}>{BUTTON_LABELS[variant]}</Button>
              <Button variant={variant} size="lg">
                {BUTTON_LABELS[variant]}
              </Button>
              <Button variant={variant} testOnly_pressed>
                {BUTTON_LABELS[variant]}
              </Button>
            </Row>
          ))}
          <Row>
            <Button disabled>{sample.start}</Button>
            <Button loading loadingText={sample.saving}>
              {sample.start}
            </Button>
            <Button icon="play">{sample.start}</Button>
          </Row>
          <Button size="lg" block>
            {sample.start}
          </Button>
        </Section>

        <Section title={text.sections.links}>
          <TextLink>{sample.seeWeek}</TextLink>
          <TextLink testOnly_pressed>{sample.seeWeek}</TextLink>
          <Text>
            {sample.inlineSentence} <TextLink inline>{sample.inlineLink}</TextLink>
          </Text>
        </Section>

        <Section title={text.sections.iconButtons}>
          <Row>
            <IconButton icon="close" accessibilityLabel={sample.close} />
            <IconButton icon="back" variant="ghost" accessibilityLabel={sample.close} />
            <IconButton icon="listen" variant="round" accessibilityLabel={sample.listen} />
            <IconButton icon="listen" variant="round" accessibilityLabel={sample.listen} testOnly_pressed />
            <IconButton icon="close" disabled accessibilityLabel={sample.close} />
            <IconButton icon="listen" loading accessibilityLabel={sample.listen} />
          </Row>
        </Section>

        <Section title={text.sections.cards}>
          <Card title={sample.cardTitle}>
            <Text>{sample.cardBody}</Text>
            <Card variant="sunken">
              <Text>{sample.cardSunken}</Text>
            </Card>
          </Card>
          <Card title={sample.seeWeek}>
            {sample.listItems.map((item, index) => (
              <View key={item} style={{ gap: theme.spacing['space-3'] }}>
                {index > 0 ? <Divider /> : null}
                <Text>{item}</Text>
              </View>
            ))}
          </Card>
          <Card variant="interactive" title={sample.cardTitle} onPress={() => {}}>
            <Text color="ink-muted">{sample.cardBody}</Text>
          </Card>
          <Card size="sm" title={sample.cardTitle} />
          <Card size="lg" title={sample.cardTitle} />
        </Section>

        <Section title={text.sections.badges}>
          <Row>
            {OCCURRENCE_STATUSES.map((status) => (
              <StatusBadge key={status} status={status} />
            ))}
          </Row>
        </Section>

        <Section title={text.sections.crystals}>
          <Row>
            <CrystalChip amount={45} />
            <CrystalChip amount={20} variant="pending" />
            <CrystalChip amount={1} />
            <CrystalChip amount={120} size="lg" />
          </Row>
        </Section>

        <Section title={text.sections.avatars}>
          <Row>
            <Avatar name="Luísa Souza" color="gold" size="sm" />
            <Avatar name="João Souza" color="dusk" />
            <Avatar name="Ana Souza" color="teal" size="lg" />
            <Avatar name="Bruno Souza" color="terracotta" size="lg" />
          </Row>
        </Section>

        <Section title={text.sections.fields}>
          <TextField label={sample.name} hint={sample.nameHint} />
          <TextField label={sample.password} secureTextEntry error={sample.passwordError} />
          <TextField label={sample.familyCode} success={sample.familyCodeOk} defaultValue="ABCD2345" />
          <TextField label={sample.nickname} optional />
          <TextField label={sample.disabledField} disabled defaultValue="ana@exemplo.com" />
          <CodeField label={sample.pairingCode} value={code} onChangeCode={setCode} />
        </Section>

        <Section title={text.sections.toggles}>
          <Toggle label={sample.sounds} description={sample.soundsDescription} value={sounds} onValueChange={setSounds} />
          <Toggle label={sample.sounds} description={sample.lockedDescription} value={false} disabled onValueChange={() => {}} />
        </Section>

        <Section title={text.sections.states}>
          <Card>
            <EmptyState
              icon="map"
              title={sample.emptyTitle}
              description={sample.emptyDescription}
              action={<Button variant="secondary" align="center">{sample.seeWeek}</Button>}
            />
          </Card>
          <Card>
            <LoadingState label={sample.loadingTasks} />
          </Card>
          <Card>
            <LoadingState variant="indicator" label={sample.loadingTasks} />
          </Card>
          <Card>
            <ErrorState title={sample.errorTitle} description={sample.errorDescription} onRetry={() => {}} />
          </Card>
        </Section>

        <Section title={text.sections.alerts}>
          <AlertBanner tone="info" message={sample.alertInfo} onDismiss={() => {}} />
          <AlertBanner tone="help" message={sample.alertHelp} action={{ label: sample.seeRequest, onPress: () => {} }} />
          <AlertBanner tone="pending" message={sample.alertPending} />
          <AlertBanner tone="success" message={sample.alertSuccess} />
          <AlertBanner tone="error" message={sample.alertError} />
        </Section>

        <Section title={text.sections.icons}>
          <Row>
            {(Object.keys(ICONS) as IconName[]).map((name) => (
              <View key={name} style={{ alignItems: 'center', width: theme.size['avatar-lg'] }}>
                <Icon name={name} label={name} />
                <Text variant="caption" color="ink-muted">
                  {name}
                </Text>
              </View>
            ))}
          </Row>
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

type ComponentsCatalogProps = {
  /** Time zone of the auto theme; without it, the device's (as the app before sign-in). */
  timeZone?: string;
  /** A fixed instant for the auto theme; without it, the clock. */
  now?: Date;
};

/** The catalog with its own preferences: the selectors change only this screen. */
export function ComponentsCatalog({ timeZone, now }: ComponentsCatalogProps = {}) {
  const [saved, setSaved] = useState<SavedPreferences>(() => defaultPreferences('child'));
  return (
    <AppThemeProvider saved={saved} timeZone={timeZone} now={now}>
      <Catalog saved={saved} onChange={setSaved} />
    </AppThemeProvider>
  );
}
