export const messages = {
  metadata: {
    title: 'Hackathon FIAP',
    description: 'Rotinas para famílias, no ritmo de cada criança.',
  },
  // Fixed texts of the Design System components in src/components/ui.
  ui: {
    loading: 'Carregando…',
    showPassword: 'Mostrar senha',
    errorPrefix: 'Erro:',
    characterCount: (count: number, max: number) => `${count} de ${max} caracteres`,
  },
  home: {
    title: 'Seu dia, no seu ritmo',
    description: 'Aqui a família organiza a rotina em conjunto, um passo de cada vez.',
    coreVersion: 'Versão do core:',
    signIn: 'Entrar',
    signUp: 'Criar conta',
  },
  auth: {
    fields: {
      name: 'Nome',
      email: 'E-mail',
      password: 'Senha',
      passwordConfirmation: 'Confirme a senha',
    },
    passwordHint:
      'Use pelo menos 8 caracteres. Uma frase fácil de lembrar funciona bem. Evite seu nome, seu e-mail e senhas muito usadas.',
    errorSummaryTitle: 'Falta ajustar algumas coisas:',
    errors: {
      name_required: 'Escreva seu nome para continuar.',
      email_required: 'Escreva seu e-mail para continuar.',
      email_invalid: 'Confira o e-mail. Ele precisa ser parecido com nome@exemplo.com.',
      password_required: 'Escreva sua senha para continuar.',
      password_mismatch: 'As duas senhas estão diferentes. Digite a mesma senha nos dois campos.',
      too_short: 'A senha precisa ter pelo menos 8 caracteres.',
      too_long:
        'A senha ficou longa demais. Use até 72 caracteres; letras com acento e emojis ocupam mais espaço.',
      contains_personal_info: 'Escolha uma senha que não use seu nome nem seu e-mail.',
      too_common: 'Essa senha é muito usada e fácil de adivinhar. Que tal uma frase só sua?',
      invalid_credentials: 'E-mail ou senha não conferem.',
      email_taken: 'Já existe uma conta com esse e-mail. Você pode entrar com ela.',
      weak_password: 'Essa senha não foi aceita. Tente uma senha mais longa ou diferente.',
      rate_limited: 'Foram muitas tentativas seguidas. Espere alguns minutos e tente de novo.',
      unknown: 'Não foi possível concluir agora. Tente de novo em instantes.',
    },
    signUp: {
      title: 'Criar conta',
      description: 'Crie a conta de responsável para organizar a rotina da família.',
      submit: 'Criar conta',
      submitting: 'Criando conta…',
      hasAccount: 'Já tem conta?',
      signInLink: 'Entrar',
    },
    signIn: {
      title: 'Entrar',
      description: 'Entre com o e-mail e a senha da sua conta de responsável.',
      submit: 'Entrar',
      submitting: 'Entrando…',
      noAccount: 'Ainda não tem conta?',
      signUpLink: 'Criar conta',
    },
  },
  dashboard: {
    greeting: (name: string) => `Olá, ${name}`,
    loading: 'Carregando…',
    description: 'Este é o seu painel. Em breve, a rotina da família aparece aqui.',
    signOut: 'Sair',
  },
  errorScreen: {
    retry: 'Tentar de novo',
    code: (digest: string) => `Código: ${digest}`,
    dashboard: {
      title: 'Não deu para abrir o seu painel agora',
      description: 'Pode ser uma instabilidade rápida. Tente de novo em instantes.',
    },
    global: {
      title: 'Não deu para abrir esta página agora',
      description: 'Pode ser uma instabilidade rápida. Tente de novo em instantes.',
    },
  },
} as const;
