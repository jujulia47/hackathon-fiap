// Components catalog, for development only: every Design System component in its main states, with
// a theme, text size, dyslexia font and reduced motion selector to check them on the phone.
// Loaded only by src/app/(dev)/components.tsx inside if (__DEV__), so it never reaches a production bundle.
import { OCCURRENCE_STATUSES, THEME_PREFERENCES, defaultPreferences, FONT_SCALE_LEVELS, type SavedPreferences } from '@hackathon/core';
import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ICONS, Icon, type IconName } from '@/components/icons';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Avatar } from '@/components/ui/avatar';
import { BUTTON_VARIANTS, Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CodeField } from '@/components/ui/code-field';
import { CrystalChip } from '@/components/ui/crystal-chip';
import { Divider } from '@/components/ui/divider';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { IconButton } from '@/components/ui/icon-button';
import { LoadingState } from '@/components/ui/loading-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { Toggle } from '@/components/ui/toggle';
import { devMessages } from '@/messages/dev.pt-BR';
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

function Catalog({ saved, onChange }: { saved: SavedPreferences; onChange: (saved: SavedPreferences) => void }) {
  const theme = useTheme();
  const [code, setCode] = useState('');
  const [sounds, setSounds] = useState(true);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors['surface-page'] }}>
      <ScrollView contentContainerStyle={{ gap: theme.spacing['space-8'], padding: theme.spacing['space-4'] }}>
        <View style={{ gap: theme.spacing['space-2'] }}>
          <Text variant="title-xl">{text.catalogTitle}</Text>
          <Text color="ink-muted">{text.catalogDescription}</Text>
        </View>

        <Card title={text.theme}>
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
              action={<Button variant="secondary">{sample.seeWeek}</Button>}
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
