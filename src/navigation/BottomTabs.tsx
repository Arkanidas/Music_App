import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  BottomTabBarProps,
  createBottomTabNavigator,
} from '@react-navigation/bottom-tabs';
import type { NavigatorScreenParams } from '@react-navigation/native';
import { ComponentProps } from 'react';
import { QueueScreen, SettingsScreen } from '../screens';
import { BlurTargetScreen, BlurTargetsProvider } from '../theme/BlurTarget';
import { GlassTabBar } from './GlassTabBar';
import { HomeStack } from './HomeStack';
import { PlaylistsStack } from './PlaylistsStack';
import type { PlaylistsStackParamList } from './PlaylistsStack';

// Lists every tab and the parameters its screen takes. TypeScript uses this
// to check navigation calls like navigation.navigate('Queue').
// Playlists can also be told which of its own pages to open, e.g.
// navigate('Playlists', { screen: 'Playlist', params: { playlistId } }).
export type TabParamList = {
  Home: undefined;
  Queue: undefined;
  Playlists: NavigatorScreenParams<PlaylistsStackParamList> | undefined;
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
// inactive colour chosen by GlassTabBar. It is defined outside the component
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

// Draws our own glass tab bar instead of the default one.
// Defined outside the component so it isn't rebuilt on every render.
const renderTabBar = (props: BottomTabBarProps) => <GlassTabBar {...props} />;

// Wraps every tab's screen in its own blur target (with the aurora behind
// it), so the glass tab bar has something to blur on Android.
const renderScreenLayout = ({
  route,
  children,
}: {
  route: { key: string };
  children: React.ReactNode;
}) => <BlurTargetScreen routeKey={route.key}>{children}</BlurTargetScreen>;

export function BottomTabs() {
  return (
    <BlurTargetsProvider>
      <Tab.Navigator
        tabBar={renderTabBar}
        screenLayout={renderScreenLayout}
        // screenOptions applies to every tab. As a function it receives
        // the current `route`, so we can choose the right icon for each tab.
        screenOptions={({ route }) => ({
          headerShown: false, // no title bar at the top for now
          // Screens are see-through so the aurora behind the app shows.
          sceneStyle: { backgroundColor: 'transparent' },
          tabBarIcon: renderTabIcon(route.name),
        })}
      >
        {/* The order here is the order the tabs appear, from left to right */}
        {/* Home is a stack, so it can open pages like RecentSongs inside the tab */}
        <Tab.Screen name="Home" component={HomeStack} />
        <Tab.Screen name="Queue" component={QueueScreen} />
        <Tab.Screen name="Playlists" component={PlaylistsStack} />
        <Tab.Screen name="Settings" component={SettingsScreen} />
      </Tab.Navigator>
    </BlurTargetsProvider>
  );
}
