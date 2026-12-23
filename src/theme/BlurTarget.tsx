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
import { LinearGradient } from 'expo-linear-gradient';
import { colors } from './colors';

// On Android a BlurView can only blur what is inside a <BlurTargetView>,
// and the BlurView itself must NOT be inside that target.
//
// So each tab's screen gets its own BlurTargetView (with the background inside),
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

// Lets anything inside a tab find that tab's own blur target, for example
// a popup menu that wants to blur the screen behind it.
const OwnBlurTargetContext = createContext<BlurTargetRef | undefined>(
  undefined,
);

export function useScreenBlurTarget(): BlurTargetRef | undefined {
  return useContext(OwnBlurTargetContext);
}

// Wraps one tab's screen: the background at the back, the screen on top,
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
      {/* Static dark purple background: lighter purple at the top fading to
          near-black. (The animated aurora in AuroraBackground.tsx is kept
          for later; swap it in here to bring it back.) */}
      <LinearGradient
        colors={[colors.backgroundTop, colors.background]}
        locations={[0, 0.6]}
        style={StyleSheet.absoluteFill}
      />
      <OwnBlurTargetContext.Provider value={ref}>
        {children}
      </OwnBlurTargetContext.Provider>
    </BlurTargetView>
  );
}

// Makes its children blurrable by their own popups, like the song menu,
// without adding a background. App.tsx wraps all the pages in one, so popups
// work on every page. It passes its own `targetRef`, because the Now Playing
// pill, which sits outside the pages, blurs them too.
export function OwnBlurTarget({
  children,
  targetRef,
}: {
  children: ReactNode;
  targetRef?: BlurTargetRef;
}) {
  const ownRef = useRef<ComponentRef<typeof View>>(null);
  const ref = targetRef ?? ownRef;
  return (
    <BlurTargetView ref={ref} style={styles.fill}>
      <OwnBlurTargetContext.Provider value={ref}>
        {children}
      </OwnBlurTargetContext.Provider>
    </BlurTargetView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
});
