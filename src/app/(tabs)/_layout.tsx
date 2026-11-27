// import { Ionicons } from '@expo/vector-icons';
// import { Tabs } from 'expo-router';
// import { BlurView } from 'expo-blur';
// import { Platform, StyleSheet, View } from 'react-native';

// const TAB_BAR_HEIGHT = Platform.OS === 'ios' ? 84 : 64;

// export default function TabLayout() {
//   return (
//     <Tabs
//       screenOptions={{
//         headerShown: false,
//         tabBarActiveTintColor: '#2563eb',
//         tabBarInactiveTintColor: '#94a3b8',
//         tabBarLabelStyle: styles.tabLabel,
//         tabBarStyle: styles.tabBar,
//         tabBarBackground: () =>
//           Platform.OS === 'ios' ? (
//             <BlurView intensity={85} tint="light" style={StyleSheet.absoluteFill} />
//           ) : (
//             <View style={styles.androidTabBackground} />
//           ),
//       }}
//     >
//       <Tabs.Screen
//         name="index"
//         options={{
//           title: 'Writing',
//           tabBarIcon: ({ color, focused }) => (
//             <Ionicons name={focused ? 'create' : 'create-outline'} size={23} color={String(color)} />
//           ),
//         }}
//       />
//       <Tabs.Screen
//         name="explore"
//         options={{
//           title: 'Games',
//           tabBarIcon: ({ color, focused }) => (
//             <Ionicons name={focused ? 'game-controller' : 'game-controller-outline'} size={23} color={String(color)} />
//           ),
//         }}
//       />
//       <Tabs.Screen
//         name="settings"
//         options={{
//           title: 'Settings',
//           tabBarIcon: ({ color, focused }) => (
//             <Ionicons name={focused ? 'settings' : 'settings-outline'} size={23} color={String(color)} />
//           ),
//         }}
//       />
//     </Tabs>
//   );
// }

// const styles = StyleSheet.create({
//   tabBar: {
//     height: TAB_BAR_HEIGHT,
//     paddingTop: 7,
//     paddingBottom: Platform.OS === 'ios' ? 22 : 8,
//     borderTopWidth: StyleSheet.hairlineWidth,
//     borderTopColor: '#dbe3ef',
//     backgroundColor: Platform.OS === 'ios' ? 'transparent' : '#ffffff',
//     elevation: 0,
//   },
//   androidTabBackground: {
//     ...StyleSheet.absoluteFillObject,
//     backgroundColor: '#ffffff',
//   },
//   tabLabel: {
//     fontSize: 11,
//     fontWeight: '600',
//   },
// });

import { NativeTabs } from 'expo-router/native-tabs';
import { useColorScheme } from 'react-native';
import { Colors } from '../../constants/theme';
import { useSubscription } from '../../contexts/subscription-context';

export default function TabLayout() {
  const isDark = useColorScheme() === 'dark';
  const theme = Colors[isDark ? 'dark' : 'light'];
  const { hasPremiumAccess } = useSubscription();

  return (
    <NativeTabs
        tintColor={theme.primary}
        backgroundColor={theme.backgroundElement}
        blurEffect="none"
        iconColor={{ default: theme.textSecondary, selected: theme.primary }}
        labelStyle={{
            default: { color: theme.textSecondary, fontSize: 10, fontWeight: '500' },
            selected: { color: theme.primary, fontSize: 10, fontWeight: '600' },
        }}
    >
      {/* Tab 1: Dashboard */}
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Dashboard</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="house" md="home" />
      </NativeTabs.Trigger>

        {/* Tab 2: Writing */}
      <NativeTabs.Trigger name="writing">
        <NativeTabs.Trigger.Label>Writing</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="square.and.pencil" md="edit" />
      </NativeTabs.Trigger>

      {/* Tab 3: Speaking */}
      <NativeTabs.Trigger name="speaking">
        <NativeTabs.Trigger.Label>Speaking</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="mic" md="mic" />
      </NativeTabs.Trigger>

      {/* Tab 4: This tab becomes the plans page until Premium access is active. */}
      <NativeTabs.Trigger name="games">
        <NativeTabs.Trigger.Label>
          {hasPremiumAccess ? 'Games' : 'Plans'}
        </NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={hasPremiumAccess ? 'gamecontroller.fill' : 'creditcard'}
          md={hasPremiumAccess ? 'sports_esports' : 'sell'}
        />
      </NativeTabs.Trigger>

      {/* Tab 5: Settings */}
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="gearshape.fill" md="settings" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
