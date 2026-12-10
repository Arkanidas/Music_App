import { BlurTargetView } from 'expo-blur';
import {
  ComponentRef,
  createContext,
  ReactNode,
  RefObject,
  useContext,
  useRef,
} from 'react';
import { StyleSheet, View } from 'react-native';
import { AuroraBackground } from '../components/AuroraBackground';

// On Android a BlurView can only blur what is inside a <BlurTargetView>,
// and the BlurView itself must NOT be inside that target.
//
// So each tab's screen gets its own BlurTargetView (with the aurora inside),
// and the glass tab bar, which sits outside the screens, blurs the target
// of whichever tab is open. iOS doesn't need any of this; there the
// target is simply ignored.

export type BlurTargetRef = RefObject<ComponentRef<typeof View> | null>;

// A lookup table: tab route key → that tab's blur target.
type Registry = Map<string, BlurTargetRef>;

const BlurTargetsContext = createContext<Registry | null>(null);

// Wrap the tab navigator in this, so screens and the tab bar share one table.
export function BlurTargetsProvider({ children }: { children: ReactNode }) {
  // useRef keeps the same Map for the whole lifetime of the app.
  const registry = useRef<Registry>(new Map()).current;
  return (
    <BlurTargetsContext.Provider value={registry}>
      {children}
    </BlurTargetsContext.Provider>
  );
}

// For the tab bar: the blur target of the tab with this key.
export function useBlurTarget(routeKey: string): BlurTargetRef | undefined {
  return useContext(BlurTargetsContext)?.get(routeKey);
}

// Wraps one tab's screen: the aurora at the back, the screen on top,
// both inside a BlurTargetView so the tab bar can blur them.
export function BlurTargetScreen({
  routeKey,
  children,
}: {
  routeKey: string;
  children: ReactNode;
}) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const registry = useContext(BlurTargetsContext);
  // Register during render: screens render before the tab bar, so the
  // tab bar always finds the target of the open tab.
  registry?.set(routeKey, ref);

  return (
    <BlurTargetView ref={ref} style={styles.fill}>
      <AuroraBackground />
      {children}
    </BlurTargetView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
});
