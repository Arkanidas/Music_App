import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { NavigatorScreenParams } from '@react-navigation/native';
import { PlayerScreen } from '../screens/PlayerScreen';
import { BottomTabs } from './BottomTabs';
import type { TabParamList } from './BottomTabs';

// The app's top level: all the tabs, and the full player, which slides up
// over them (covering the tab bar), like Spotify's.
export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  Player: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Tabs" component={BottomTabs} />
      <Stack.Screen
        name="Player"
        component={PlayerScreen}
        options={{
          // Slides up from the bottom and covers the whole screen.
          presentation: 'fullScreenModal',
          animation: 'slide_from_bottom',
        }}
      />
    </Stack.Navigator>
  );
}
