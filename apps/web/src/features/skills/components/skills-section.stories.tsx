import preview from '#.storybook/preview';
import { expect, within } from 'storybook/test';
import { ThemeMatrix } from '@/components/ui/story-support';
import { messages } from '@/messages/pt-BR';
import { FakeProviders } from '@/testing/fake-providers';
import { FAKE_CHILD, fakeFootprint, fakeSkillProgress, type FakeOptions } from '@/testing/fake-repositories';
import { SkillProgressList } from './skill-progress-list';
import { SkillsSection } from './skills-section';

const text = messages.children.skills;

// Luísa's skills, footprints newest first (sample data of the stories).
const BED = { title: 'Arrumar a cama', icon: 'bed', category: 'home' as const };
const ORGANIZATION = fakeSkillProgress({
  skillId: 'organization',
  level: 'with_reminder',
  daysPracticed: 5,
  footprints: [
    fakeFootprint({ id: 'o1', day: '2026-12-22' }),
    fakeFootprint({ id: 'o2', day: '2026-12-21' }),
    fakeFootprint({ id: 'o3', day: '2026-12-20', result: 'reminded' }),
    fakeFootprint({ id: 'o4', day: '2026-12-19', task: BED }),
    fakeFootprint({ id: 'o5', day: '2026-12-18', result: 'not_done' }),
  ],
});
const SCHOOL = fakeSkillProgress({
  skillId: 'school',
  key: 'school',
  name: 'Escola e estudos',
  icon: 'school',
  level: 'with_help',
  daysPracticed: 3,
  footprints: [
    fakeFootprint({ id: 's1', day: '2026-12-22', weight: 0.5, result: 'reminded' }),
    fakeFootprint({ id: 's2', day: '2026-12-21', weight: 0.5 }),
    fakeFootprint({ id: 's3', day: '2026-12-20', weight: 0.5, result: 'helped' }),
    fakeFootprint({ id: 's4', day: '2026-12-19', weight: 0.5, result: 'reminded' }),
  ],
});
const TIME = fakeSkillProgress({
  skillId: 'time',
  key: 'time',
  name: 'Tempo e rotina',
  icon: 'time',
  level: 'independent',
  daysPracticed: 1,
  footprints: [fakeFootprint({ id: 't1', day: '2026-12-22', task: BED })],
});
const HOME = fakeSkillProgress({ skillId: 'home', key: 'home', name: 'Casa e família', icon: 'home', level: 'with_help' });
const SKILLS = [ORGANIZATION, SCHOOL, TIME, HOME];

const WITH_SKILLS: FakeOptions = { skillProgress: { [FAKE_CHILD.id]: SKILLS } };

const meta = preview.meta({
  title: 'Família/SkillsSection',
  component: SkillsSection,
  args: { child: FAKE_CHILD },
  decorators: [
    (Story, { parameters }) => (
      <FakeProviders {...((parameters.fakes as FakeOptions | undefined) ?? WITH_SKILLS)}>
        <Story />
      </FakeProviders>
    ),
  ],
});

/** The element of one skill (data-skill). */
function skillOf(canvasElement: HTMLElement, id: string): HTMLElement {
  const element = canvasElement.querySelector<HTMLElement>(`[data-skill="${id}"]`);
  if (!element) throw new Error(`No skill ${id}`);
  return element;
}

export const WithSkills = meta.story({
  name: 'Com habilidades',
  play: async ({ canvas, canvasElement }) => {
    await expect(await canvas.findByRole('heading', { name: 'Organização', level: 3 })).toBeVisible();
    const organization = within(skillOf(canvasElement, 'organization'));
    await expect(organization.getByText('Com lembrete')).toBeVisible();
    await expect(organization.getByText('Nível 2 de 3: com lembrete')).toBeInTheDocument();
    await expect(organization.getByText('3 de 5 sozinho para revelar a próxima parte do mapa')).toBeVisible();
    await expect(organization.getByText('Falta 1 pegada sozinho para subir')).toBeVisible();
    await expect(organization.getByText('Praticou em 5 dos últimos 7 dias')).toBeVisible();
    // The trail: a list read as a summary, each footprint with its mark and its task.
    const trail = organization.getByRole('list', { name: 'Últimas 5: 3 sozinho, 1 com lembrete, 1 não feita' });
    await expect(within(trail).getAllByRole('listitem')).toHaveLength(5);
    await expect(within(trail).getByText('Não feita, Preparar a mochila, 18/12')).toBeInTheDocument();
    await expect(within(trail).getByText('Sozinho, Arrumar a cama, 19/12')).toBeInTheDocument();
    // Not done: the empty outline (no icon); the marks: their icon.
    await expect(trail.querySelector('[data-footprint="not_done"] svg')).toBeNull();
    await expect(trail.querySelectorAll('[data-footprint="independent"] svg')).toHaveLength(3);

    const school = within(skillOf(canvasElement, 'school'));
    await expect(school.getByText('1,5 de 5 com lembrete ou sozinho para revelar a próxima parte do mapa')).toBeVisible();
    await expect(school.getByText('Com lembrete, Preparar a mochila, 22/12, meia pegada (habilidade secundária)')).toBeInTheDocument();
    // A half footprint is smaller.
    const half = skillOf(canvasElement, 'school').querySelector<HTMLElement>('[data-footprint]')!;
    const whole = skillOf(canvasElement, 'organization').querySelector<HTMLElement>('[data-footprint]')!;
    await expect(half.getBoundingClientRect().width).toBeLessThan(whole.getBoundingClientRect().width);

    await expect(within(skillOf(canvasElement, 'time')).getByText(text.top)).toBeVisible();
    await expect(within(skillOf(canvasElement, 'home')).getByText(text.noFootprints)).toBeVisible();
  },
});

export const Empty = meta.story({
  name: 'Vazio',
  parameters: { fakes: { skillProgress: {} } satisfies FakeOptions },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(text.empty)).toBeVisible();
  },
});

export const Loading = meta.story({ name: 'Carregando', parameters: { fakes: { skillQueries: 'pending' } satisfies FakeOptions } });

export const Failed = meta.story({
  name: 'Erro',
  parameters: { fakes: { skillQueries: { error: { kind: 'infrastructure', cause: 'offline' } } } satisfies FakeOptions },
  play: async ({ canvas }) => {
    await expect(await canvas.findByText(text.loadError)).toBeVisible();
  },
});

/** The list in the four themes (axe checks each one). */
export const AllThemes = meta.story({
  name: 'Todos os temas',
  render: () => (
    <ThemeMatrix>
      <SkillProgressList childName="Luísa" skills={SKILLS} />
    </ThemeMatrix>
  ),
});
