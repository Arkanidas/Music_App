import { MaterialCommunityIcons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { ComponentProps } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  HomeScreen,
  PlaylistsScreen,
  QueueScreen,
  SettingsScreen,
} from '../screens';
import { colors } from '../theme/colors';

// Lists every tab and the parameters its screen takes.
// None take any yet, so each is `undefined`. TypeScript uses this
// to check navigation calls like navigation.navigate('Queue').
export type TabParamList = {
  Home: undefined;
  Queue: undefined;
  Playlists: undefined;
  Settings: undefined;
};

// The type of a valid icon name, so a typo in a name is a compile error.
type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

// Each tab gets a filled icon when it is selected and an outline icon when it is not.
const TAB_ICONS: Record<
  keyof TabParamList,
  { active: IconName; inactive: IconName }
> = {
  Home: { active: 'home', inactive: 'home-outline' },
  Queue: { active: 'music-note', inactive: 'music-note-outline' },
  Playlists: { active: 'playlist-music', inactive: 'playlist-music-outline' },
  Settings: { active: 'cog', inactive: 'cog-outline' },
};

// Returns the function React Navigation calls to draw one tab's icon.
// `focused` is true for the selected tab. `color` is the active or
// inactive tint set in screenOptions. It is defined outside the component
// so it is not rebuilt on every render.
function renderTabIcon(routeName: keyof TabParamList) {
  return ({
    focused,
    color,
    size,
  }: {
    focused: boolean;
    color: string;
    size: number;
  }) => {
    const icons = TAB_ICONS[routeName];
    return (
      <MaterialCommunityIcons
        name={focused ? icons.active : icons.inactive}
        size={size}
        color={color}
      />
    );
  };
}

// Builds the navigator. It returns a <Tab.Navigator> that holds <Tab.Screen> entries.
const Tab = createBottomTabNavigator<TabParamList>();

// Height of the bar's content (icon + label), not counting the phone's
// bottom safe area (the home indicator on iPhone, gesture bar on Android).
const TAB_BAR_HEIGHT = 56;

export function BottomTabs() {
  // How much space the system UI takes at the bottom of the screen.
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      // screenOptions applies to every tab. As a function it receives
      // the current `route`, so we can choose the right icon for each tab.
      screenOptions={({ route }) => ({
        headerShown: false, // no title bar at the top for now
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.border,
          // Fixed height plus the safe area, so the bar is the same visible
          // size on every phone and never sits under the home indicator.
          height: TAB_BAR_HEIGHT + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom + 4,
        },
        tabBarIcon: renderTabIcon(route.name),
      })}
    >
      {/* The order here is the order the tabs appear, from left to right */}
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Queue" component={QueueScreen} />
      <Tab.Screen name="Playlists" component={PlaylistsScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}
