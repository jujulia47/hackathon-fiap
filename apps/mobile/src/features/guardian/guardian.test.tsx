import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, within } from 'expo-router/testing-library';
import { AccessibilityInfo } from 'react-native';

import ChildLayout from '@/app/(child)/_layout';
import ChildHomeRoute from '@/app/(child)/home';
import GuardianLoginRoute from '@/app/(entry)/guardian-login';
import PairRoute from '@/app/(entry)/pair';
import WelcomeRoute from '@/app/(entry)/welcome';
import GuardianLayout from '@/app/(guardian)/_layout';
import AlertsRoute from '@/app/(guardian)/alerts';
import ChildrenRoute from '@/app/(guardian)/children';
import ConfirmationsRoute from '@/app/(guardian)/confirmations';
import IndexRoute from '@/app/index';
import { messages } from '@/messages/pt-BR';
import { fabricStyleProblems } from '@/testing/fabric-styles';
import {
  FAKE_GUARDIAN_CONTEXT,
  fakeConfirmation,
  fakeHelpRequest,
  fakeNoticeEntry,
  fakeRepositories,
  type FakeOptions,
} from '@/testing/fake-repositories';
import { freezeClock } from '@/testing/freeze-clock';
import { renderApp } from '@/testing/render-app';

const login = messages.guardianLogin;
const text = messages.guardian;

const ROUTES = {
  index: IndexRoute,
  '(entry)/welcome': WelcomeRoute,
  '(entry)/pair': PairRoute,
  '(entry)/guardian-login': GuardianLoginRoute,
  '(guardian)/_layout': GuardianLayout,
  '(guardian)/alerts': AlertsRoute,
  '(guardian)/confirmations': ConfirmationsRoute,
  '(guardian)/children': ChildrenRoute,
  '(child)/_layout': ChildLayout,
  '(child)/home': ChildHomeRoute,
};

/** Ana's phone, signed in: the guardian's area. */
async function openGuardian(path = '/', options: FakeOptions = {}) {
  const fakes = fakeRepositories({ userId: 'guardian-user', context: FAKE_GUARDIAN_CONTEXT, ...options });
  await renderApp(ROUTES, fakes.all, path);
  return fakes;
}

let focus: jest.SpiedFunction<typeof AccessibilityInfo.sendAccessibilityEvent>;

beforeEach(() => {
  freezeClock();
  focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('"Sou responsável": the login', () => {
  const openLogin = async (options: FakeOptions = {}) => {
    // No session until the sign-in; then Ana's.
    const fakes = fakeRepositories({ userId: null, context: FAKE_GUARDIAN_CONTEXT, ...options });
    await renderApp(ROUTES, fakes.all);
    await fireEvent.press(await screen.findByRole('button', { name: messages.welcome.guardian }));
    expect(await screen.findByRole('header', { name: login.title })).toBeOnTheScreen();
    expect(screen).toHavePathname('/guardian-login');
    return fakes;
  };
  const fill = async (email: string, password: string) => {
    await fireEvent.changeText(screen.getByTestId('guardian-login-email'), email);
    await fireEvent.changeText(screen.getByTestId('guardian-login-password'), password);
  };
  const submit = () => fireEvent.press(screen.getByRole('button', { name: login.submit }));

  it('email and password open the guardian area, on "Alertas"', async () => {
    const fakes = await openLogin();
    await fill('  ana@example.com ', 'senha certa');
    await submit();
    expect(await screen.findByText(text.hello('Ana'))).toBeOnTheScreen();
    expect(screen).toHavePathname('/alerts');
    expect(fakes.session.signInWithPassword).toHaveBeenCalledWith({ email: 'ana@example.com', password: 'senha certa' });
    expect(fakes.childMode.set).toHaveBeenCalledWith(null);
  });

  it('only presence checks, each field says its own; nothing is sent', async () => {
    const fakes = await openLogin();
    await submit();
    expect(screen.getByText(login.fields.email_required)).toBeOnTheScreen();
    expect(screen.getByText(login.fields.password_required)).toBeOnTheScreen();
    expect(fakes.session.signInWithPassword).not.toHaveBeenCalled();
  });

  it.each([
    ['invalid_credentials', login.failures.invalid_credentials],
    ['email_taken', login.failures.invalid_credentials],
    ['rate_limited', login.failures.rate_limited],
    ['unknown', login.failures.unknown],
  ] as const)('%s: the web\'s message, in a banner that takes the focus; the password is cleared', async (code, message) => {
    await openLogin({ signIn: code });
    await fill('ana@example.com', 'errada');
    await submit();
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(focus).toHaveBeenCalled();
    expect(screen.getByTestId('guardian-login-password').props.value).toBe('');
    expect(screen).toHavePathname('/guardian-login');
  });

  it('an account without a family yet: signed out again, and told to finish on the web', async () => {
    const fakes = await openLogin({ context: null });
    await fill('nova@example.com', 'senha');
    await submit();
    expect(await screen.findByText(login.failures.no_family)).toBeOnTheScreen();
    expect(fakes.session.signOut).toHaveBeenCalled();
    expect(screen).toHavePathname('/guardian-login');
  });
});

describe('the guardian area', () => {
  const OPTIONS: FakeOptions = {
    helpRequests: [fakeHelpRequest({ id: 'help-1' })],
    notices: [fakeNoticeEntry({ id: 'notice-1' }), fakeNoticeEntry({ id: 'notice-2', seq: 2, read: true, action: 'expire' })],
    queue: [
      fakeConfirmation({ id: 'c1' }),
      fakeConfirmation({ id: 'c2', task: { title: 'Arrumar a cama', icon: 'bed', category: 'home', stepCount: 0 }, awaitingConfirmationSince: '2026-12-21T22:00:00Z' }),
      fakeConfirmation({ id: 'c3', childId: 'child-2', task: { title: 'Lavar a louça', icon: 'plate', category: 'home', stepCount: 0 } }),
    ],
  };

  it('a phone with the guardian session opens on "Alertas"; the tabs say their counts', async () => {
    await openGuardian('/', OPTIONS);
    expect(await screen.findByRole('header', { name: text.alerts.title })).toBeOnTheScreen();
    expect(screen).toHavePathname('/alerts');
    const tabs = screen.getByTestId('tab-bar');
    expect(tabs.props.accessibilityLabel).toBe(text.tabsLabel);
    // One open help request and one unread notice; three items waiting.
    expect(await within(tabs).findByRole('tab', { name: 'Alertas, 2 novos' })).toBeOnTheScreen();
    expect(within(tabs).getByRole('tab', { name: 'Confirmações, 3 novos' })).toBeOnTheScreen();
    expect(within(tabs).getByRole('tab', { name: text.tabs.children })).toBeOnTheScreen();
    expect(fabricStyleProblems(screen.container)).toEqual([]);
  });

  it('the tabs open their screens', async () => {
    await openGuardian('/alerts', OPTIONS);
    await fireEvent.press(await screen.findByRole('tab', { name: 'Confirmações, 3 novos' }));
    expect(await screen.findByRole('header', { name: text.confirmations.title })).toBeOnTheScreen();
    expect(screen).toHavePathname('/confirmations');
    await fireEvent.press(screen.getByRole('tab', { name: text.tabs.children }));
    expect(await screen.findByRole('header', { name: text.children.title })).toBeOnTheScreen();
    expect(screen).toHavePathname('/children');
    expect(screen.getByRole('tab', { name: text.tabs.children }).props.accessibilityState).toMatchObject({ selected: true });
  });

  it('live: the family channel (the web\'s) is open once; a new help request raises the count', async () => {
    const fakes = await openGuardian('/alerts', OPTIONS);
    await screen.findByRole('tab', { name: 'Alertas, 2 novos' });
    expect(fakes.live.subscribeToFamily).toHaveBeenCalledWith('family-1', expect.any(Function), expect.any(Function));
    expect(fakes.familyChannel.open).toBe(1);

    fakes.addHelpRequest(fakeHelpRequest({ id: 'help-2', childId: 'child-2', task: { title: 'Lavar a louça', icon: 'plate', category: 'home' } }));
    await act(async () => fakes.familyChannel.change('help_requests'));
    expect(await screen.findByRole('tab', { name: 'Alertas, 3 novos' })).toBeOnTheScreen();
    expect(await screen.findByText('Caio pediu ajuda em Lavar a louça')).toBeOnTheScreen();

    fakes.replaceQueue([]);
    await act(async () => fakes.familyChannel.change('occurrences'));
    expect(await screen.findByRole('tab', { name: text.tabs.confirmations })).toBeOnTheScreen();
  });

  it('"Sair" asks first, then forgets the session and opens the welcome', async () => {
    const fakes = await openGuardian('/alerts', OPTIONS);
    await fireEvent.press(await screen.findByRole('button', { name: text.signOut }));
    const sheet = await screen.findByTestId('sign-out-sheet');
    await fireEvent.press(within(sheet).getByRole('button', { name: text.signOut }));
    expect(await screen.findByText(messages.welcome.title)).toBeOnTheScreen();
    expect(screen).toHavePathname('/welcome');
    expect(fakes.session.signOut).toHaveBeenCalled();
    expect(fakes.childMode.set).toHaveBeenCalledWith(null);
    expect(fakes.familyChannel.open).toBe(0);
  });
});

describe('Alertas', () => {
  it('the help request and "O que mudou", in the web\'s words', async () => {
    await openGuardian('/alerts', {
      helpRequests: [fakeHelpRequest({ id: 'help-1' })],
      notices: [fakeNoticeEntry({ id: 'n1' }), fakeNoticeEntry({ id: 'n2', seq: 2, action: 'postpone', actor: { id: 'g-2', name: 'Bruno' }, scheduledAt: '2026-12-22T19:30:00Z' })],
    });
    const help = await screen.findByTestId('help-help-1');
    expect(within(help).getByText('Luísa pediu ajuda em Preparar a mochila')).toBeOnTheScreen();
    expect(within(help).getByText('No passo 2')).toBeOnTheScreen();
    expect(within(help).getByText('há 10 minutos')).toBeOnTheScreen();
    expect(screen.getByText('Arrumar a cama de Luísa foi confirmada automaticamente depois de 24 horas.')).toBeOnTheScreen();
    expect(screen.getByText('Bruno mudou o horário de hoje de Arrumar a cama de Luísa para 16h30.')).toBeOnTheScreen();
  });

  it('B5-1: the level, the badge and the confidence suggestion, in the web\'s words (answered on the web)', async () => {
    await openGuardian('/alerts', {
      notices: [
        fakeNoticeEntry({ id: 'n1', action: 'level_up', entity: 'skill', task: null, details: { skillName: 'Organização', level: 'with_reminder', badge: null } }),
        fakeNoticeEntry({ id: 'n2', seq: 2, action: 'award_badge', entity: 'badge', task: null, details: { skillName: 'Organização', level: null, badge: 'path_opened' } }),
        fakeNoticeEntry({ id: 'n3', seq: 3, action: 'suggest_release_confirmation', entity: 'task', pending: true }),
      ],
    });
    expect(await screen.findByText('Organização de Luísa subiu para com lembrete.')).toBeOnTheScreen();
    expect(screen.getByText('Luísa ganhou o carimbo Caminho aberto · Organização.')).toBeOnTheScreen();
    expect(
      screen.getByText('Luísa já faz Arrumar a cama por conta própria. Quer que essa tarefa não precise mais de conferência? Responda na web, em Alertas.'),
    ).toBeOnTheScreen();
  });

  it('"Marcar como atendido": the request leaves, the banner says what the child sees', async () => {
    const fakes = await openGuardian('/alerts', { helpRequests: [fakeHelpRequest({ id: 'help-1' })] });
    await fireEvent.press(await screen.findByRole('button', { name: 'Marcar como atendido o pedido de Luísa em Preparar a mochila' }));
    expect(await screen.findByText(text.alerts.help.attended('Luísa'))).toBeOnTheScreen();
    expect(fakes.alerts.attendHelpRequest).toHaveBeenCalledWith('help-1');
    expect(await screen.findByText(text.alerts.emptyTitle)).toBeOnTheScreen();
  });

  it('"Marcar como lida" one, and "Marcar todas como lidas"', async () => {
    const fakes = await openGuardian('/alerts', {
      notices: [fakeNoticeEntry({ id: 'n1' }), fakeNoticeEntry({ id: 'n2', seq: 2, action: 'expire' }), fakeNoticeEntry({ id: 'n3', seq: 3, action: 'reactivate' })],
    });
    const line = 'Arrumar a cama de Luísa foi confirmada automaticamente depois de 24 horas.';
    await fireEvent.press(await screen.findByRole('button', { name: text.alerts.system.markReadLabel(line) }));
    expect(fakes.alerts.markNoticesRead).toHaveBeenCalledWith(['n1']);
    await fireEvent.press(await screen.findByRole('button', { name: text.alerts.system.markAllRead }));
    expect(fakes.alerts.markNoticesRead).toHaveBeenLastCalledWith(['n2', 'n3']);
    expect(await screen.findByRole('tab', { name: text.tabs.alerts })).toBeOnTheScreen();
  });

  it('empty: "Tudo tranquilo por aqui"', async () => {
    await openGuardian('/alerts');
    expect(await screen.findByText(text.alerts.emptyTitle)).toBeOnTheScreen();
  });
});

describe('Confirmações', () => {
  const QUEUE = [
    fakeConfirmation({ id: 'c1' }),
    fakeConfirmation({ id: 'c2', task: { title: 'Arrumar a cama', icon: 'bed', category: 'home', stepCount: 0 }, awaitingConfirmationSince: '2026-12-21T22:00:00Z' }),
    fakeConfirmation({ id: 'c3', childId: 'child-2', task: { title: 'Lavar a louça', icon: 'plate', category: 'home', stepCount: 0 } }),
  ];

  it('by child, oldest first, with when and how it went', async () => {
    await openGuardian('/confirmations', { queue: QUEUE });
    expect(await screen.findByRole('header', { name: 'Luísa · 2 tarefas' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Caio · 1 tarefa' })).toBeOnTheScreen();
    const items = screen.getAllByTestId(/^confirmation-/).map((item) => item.props.testID);
    expect(items).toEqual(['confirmation-c2', 'confirmation-c1', 'confirmation-c3']);
    expect(within(screen.getByTestId('confirmation-c2')).getByText('Concluída ontem às 19h')).toBeOnTheScreen();
    expect(within(screen.getByTestId('confirmation-c1')).getByText(text.confirmations.marks.independent)).toBeOnTheScreen();
  });

  it('"Confirmar" one: it leaves the queue and the banner says it', async () => {
    const fakes = await openGuardian('/confirmations', { queue: QUEUE });
    await fireEvent.press(await screen.findByRole('button', { name: 'Confirmar Preparar a mochila de Luísa' }));
    expect(await screen.findByText('Confirmada: Preparar a mochila.')).toBeOnTheScreen();
    expect(fakes.occurrences.approveOccurrence).toHaveBeenCalledWith('c1');
    expect(screen.queryByTestId('confirmation-c1')).toBeNull();
  });

  it('select two and "Confirmar selecionadas"; "Selecionar todas" is mixed meanwhile', async () => {
    const fakes = await openGuardian('/confirmations', { queue: QUEUE });
    const confirmSelected = await screen.findByRole('button', { name: text.confirmations.confirmSelected });
    expect(confirmSelected.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByRole('checkbox', { name: text.confirmations.select('Arrumar a cama') }));
    await fireEvent.press(screen.getByRole('checkbox', { name: text.confirmations.select('Lavar a louça') }));
    expect(screen.getByText('2 selecionadas')).toBeOnTheScreen();
    expect(screen.getByRole('checkbox', { name: text.confirmations.selectAll }).props.accessibilityState).toMatchObject({ checked: 'mixed' });
    await fireEvent.press(screen.getByRole('button', { name: text.confirmations.confirmSelected }));
    expect(await screen.findByText('2 confirmadas.')).toBeOnTheScreen();
    expect(fakes.occurrences.approveOccurrences).toHaveBeenCalledWith(['c2', 'c3']);
    expect(screen.getAllByTestId(/^confirmation-/)).toHaveLength(1);
  });

  it('"Pedir revisão": the note is required, then the task goes back to the child', async () => {
    const fakes = await openGuardian('/confirmations', { queue: QUEUE });
    await fireEvent.press(await screen.findByRole('button', { name: 'Pedir revisão de Preparar a mochila de Luísa' }));
    const sheet = await screen.findByTestId('revision-sheet');
    await fireEvent.press(within(sheet).getByRole('button', { name: text.confirmations.revision.submit }));
    expect(within(sheet).getByText(text.confirmations.revision.noteRequired)).toBeOnTheScreen();
    expect(fakes.occurrences.requestRevision).not.toHaveBeenCalled();

    await fireEvent.changeText(within(sheet).getByTestId('revision-note'), '  Faltou o estojo  ');
    expect(within(sheet).getByText('19 de 280')).toBeOnTheScreen();
    await fireEvent.press(within(sheet).getByRole('button', { name: text.confirmations.revision.submit }));
    expect(await screen.findByText('Revisão pedida: "Preparar a mochila" voltou para Luísa.')).toBeOnTheScreen();
    expect(fakes.occurrences.requestRevision).toHaveBeenCalledWith({ occurrenceId: 'c1', note: 'Faltou o estojo' });
    expect(screen.queryByTestId('confirmation-c1')).toBeNull();
  });

  it('empty: "Nada esperando por você"', async () => {
    await openGuardian('/confirmations');
    expect(await screen.findByText(text.confirmations.emptyTitle)).toBeOnTheScreen();
  });
});

describe('Filhos', () => {
  it('each child with the balance and "Usar como [nome]"', async () => {
    await openGuardian('/children', { crystals: { balance: 35, onTheWay: 15 } });
    const luisa = await screen.findByTestId('child-child-1');
    expect(within(luisa).getByText('Luísa Souza')).toBeOnTheScreen();
    expect(within(luisa).getByText(text.children.paired)).toBeOnTheScreen();
    expect(await within(luisa).findByLabelText(text.children.balanceLabel('Luísa', 35))).toBeOnTheScreen();
    expect(within(screen.getByTestId('child-child-2')).getByText(text.children.notPaired)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: text.children.useAs('Caio') })).toBeOnTheScreen();
  });

  it('"Usar como Luísa" opens her "Meu dia" on this phone and keeps the mode on the phone', async () => {
    const fakes = await openGuardian('/children', { day: [] });
    await fireEvent.press(await screen.findByRole('button', { name: text.children.useAs('Luísa') }));
    expect(await screen.findByTestId('my-day')).toBeOnTheScreen();
    expect(screen).toHavePathname('/home');
    expect(fakes.childMode.set).toHaveBeenCalledWith('child-1');
    expect(screen.getByRole('button', { name: messages.childMode.exitButton })).toBeOnTheScreen();
    // Her day, read with the guardian's session (the RLS lets a guardian read the family's children).
    expect(fakes.occurrences.listOccurrences).toHaveBeenCalledWith({ childIds: ['child-1'], from: '2026-12-22', to: '2026-12-22' });
  });
});
