import { useSyncExternalStore } from 'react';
import { useColorScheme as useRNColorScheme } from 'react-native';

export type ColorSchemePreference = 'system' | 'light' | 'dark';

type ExplicitColorScheme = Exclude<ColorSchemePreference, 'system'>;

let appColorScheme: ExplicitColorScheme | null = null;
const colorSchemeListeners = new Set<() => void>();
const subscribeToHydration = () => () => {};
const getHydrationSnapshot = () => true;
const getServerHydrationSnapshot = () => false;

function subscribeToAppColorScheme(listener: () => void) {
  colorSchemeListeners.add(listener);
  return () => {
    colorSchemeListeners.delete(listener);
  };
}

function getAppColorScheme() {
  return appColorScheme;
}

export function setAppColorScheme(preference: ColorSchemePreference) {
  appColorScheme = preference === 'system' ? null : preference;
  colorSchemeListeners.forEach((listener) => listener());
}

/**
 * To support static rendering, this value needs to be re-calculated on the client side for web
 */
export function useColorScheme() {
  const hasHydrated = useSyncExternalStore(
    subscribeToHydration,
    getHydrationSnapshot,
    getServerHydrationSnapshot
  );
  const appScheme = useSyncExternalStore(
    subscribeToAppColorScheme,
    getAppColorScheme,
    () => null
  );

  const colorScheme = useRNColorScheme();

  if (hasHydrated) {
    return appScheme ?? colorScheme;
  }

  return 'light';
}
