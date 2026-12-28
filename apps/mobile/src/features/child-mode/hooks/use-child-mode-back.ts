import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler } from 'react-native';

/**
 * "Usar como [filho]" (ADR-019): the Android back button never leaves the child's mode. Inside the
 * child's area it goes back as usual (a task back to "Meu dia"); on "Meu dia", the first screen of
 * the area, it does nothing (no closing the app, no going back to the guardian's screens). Leaving is
 * only through "Sair do modo criança", with the guardian's biometrics or password.
 */
export function useChildModeBack(active: boolean) {
  const pathname = usePathname();
  useEffect(() => {
    if (!active) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => pathname === '/home');
    return () => subscription.remove();
  }, [active, pathname]);
}
