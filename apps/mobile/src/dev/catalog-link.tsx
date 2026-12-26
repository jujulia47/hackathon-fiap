import { Link } from 'expo-router';

import { TextLink } from '@/components/ui/text-link';
import { devMessages } from '@/messages/dev.pt-BR';

/**
 * Link to the components catalog (/components), shown on the welcome screen in development only.
 * Loaded by a require inside `if (__DEV__)`: in a production bundle the branch is removed at build
 * time and this module, with its texts, never reaches the APK. A loose link: no underline.
 */
export function CatalogLink() {
  return (
    <Link href="/components" asChild>
      <TextLink>{devMessages.catalogLink}</TextLink>
    </Link>
  );
}
