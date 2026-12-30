import type { SkillProgressEntry } from '@hackathon/core';
import { render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { api, makeStore, StoreProvider } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { FAKE_CHILD, FAKE_CONTEXT, FakeFamilyLive, fakeFootprint, fakeRepositories, fakeSkillProgress } from '@/testing/fake-repositories';
import { SkillsSection } from './skills-section';

const text = messages.children.skills;

describe('SkillsSection', () => {
  it("live: a new footprint or a level that moved, heard on the family's channel, reads the skills again", async () => {
    const live = new FakeFamilyLive();
    const organization = fakeSkillProgress({ skillId: 'organization', level: 'with_reminder', footprints: [fakeFootprint({ id: 'o1' })] });
    const skillProgress: Record<string, SkillProgressEntry[]> = { [FAKE_CHILD.id]: [organization] };
    const repositories = fakeRepositories({ live, skillProgress });
    const store = makeStore(() => repositories);
    // The shell's subscription to the channel (LiveAppShell).
    const channel = store.dispatch(api.endpoints.familyLive.initiate(FAKE_CONTEXT.family.id));
    render(
      <StoreProvider store={store}>
        <SkillsSection child={FAKE_CHILD} />
      </StoreProvider>,
    );
    const section = await screen.findByRole('region', { name: text.title });
    await within(section).findByRole('list', { name: 'Última 1: 1 sozinho' });

    skillProgress[FAKE_CHILD.id] = [{ ...organization, footprints: [fakeFootprint({ id: 'o2', result: 'reminded' }), ...organization.footprints] }];
    live.emit('footprints');
    expect(await within(section).findByRole('list', { name: 'Últimas 2: 1 sozinho, 1 com lembrete' })).toBeVisible();

    skillProgress[FAKE_CHILD.id] = [{ ...organization, level: 'independent' }];
    live.emit('child_skills');
    await waitFor(() => expect(within(section).getByText(text.top)).toBeVisible());
    channel.unsubscribe();
  });
});
