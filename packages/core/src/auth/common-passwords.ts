// Passwords rejected by validatePassword, compared in lower case.
// The 100 most common English passwords from public breach lists, plus common Brazilian ones.
// Several are shorter than the minimum length: they stay listed so the list is complete on its own.

const ENGLISH = [
  '123456', 'password', '123456789', '12345678', '12345', 'qwerty', '1234567', '111111',
  '1234567890', '123123', 'abc123', '1234', 'password1', 'iloveyou', '1q2w3e4r', '000000',
  'qwerty123', 'zaq12wsx', 'dragon', 'sunshine', 'princess', 'letmein', '654321', 'monkey',
  '27653', '1qaz2wsx', '123321', 'qwertyuiop', 'superman', 'asdfghjkl', 'football', 'baseball',
  'welcome', 'login', 'admin', 'master', 'hello', 'freedom', 'whatever', 'qazwsx',
  'trustno1', 'starwars', 'passw0rd', 'shadow', 'michael', 'jennifer', 'computer', 'michelle',
  'charlie', 'jordan', 'hunter', 'buster', 'soccer', 'harley', 'batman', 'andrew',
  'tigger', 'robert', 'thomas', 'hockey', 'ranger', 'daniel', 'killer', 'george',
  'asshole', 'pepper', 'jessica', 'zxcvbn', 'zxcvbnm', 'ashley', 'fuckyou', 'mustang',
  'access', 'flower', 'cheese', 'internet', 'samsung', 'secret', 'summer', 'winter',
  'loveme', 'lovely', 'babygirl', 'password123', 'qwerty1', '123qwe', 'aa123456', '987654321',
  '1q2w3e', '1q2w3e4r5t', 'a123456', 'qwe123', 'asdf1234', '11111111', '00000000', '12341234',
  'abcd1234', 'changeme', 'default', 'test1234',
];

const PORTUGUESE = [
  'senha', 'senha123', 'senha1234', 'senha12345', 'minhasenha', 'mudar123', 'trocar123',
  'brasil', 'brasil123', 'flamengo', 'corinthians', 'palmeiras', 'saopaulo', 'vasco',
  'gremio', 'santos', 'botafogo', 'cruzeiro', 'fluminense', 'internacional',
  'teamo', 'teamo123', 'amor', 'amor123', 'meuamor', 'familia', 'jesus', 'jesus123',
  'deusefiel', 'gabriel', 'mariana', 'beatriz', 'felipe', 'lucas123', 'abc12345',
  'qwer1234', 'asdf123', 'mudar@123', 'admin123', 'acesso123',
];

export const COMMON_PASSWORDS: ReadonlySet<string> = new Set(
  [...ENGLISH, ...PORTUGUESE].map((password) => password.toLowerCase()),
);
