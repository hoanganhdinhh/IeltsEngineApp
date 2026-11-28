import { Appearance, useColorScheme } from 'react-native';

export { useColorScheme };

export type ColorSchemePreference = 'system' | 'light' | 'dark';

export function setAppColorScheme(preference: ColorSchemePreference) {
  Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
}
