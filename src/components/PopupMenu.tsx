import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { ComponentProps, ReactNode, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useScreenBlurTarget } from '../theme/BlurTarget';
import { colors } from '../theme/colors';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

// Where the ⋯ button is on screen, so the menu can open right next to it.
export type MenuAnchor = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type Props = {
  anchor: MenuAnchor | null; // null = closed
  onClose: () => void;
  children: ReactNode; // the header and the rows; stays while it fades out
};

const MENU_WIDTH = 250;
const GAP = 6; // space between the ⋯ button and the menu
const EDGE = 12; // the menu never gets closer than this to the screen edge

// Opens a page from a menu. iOS can't open a page over the app while the menu
// (a Modal) is still closing, so there it waits until the menu is gone.
export function openFromMenu(open: () => void) {
  if (Platform.OS === 'ios') setTimeout(open, 200);
  else open();
}

// The box every ⋯ menu is in (SongMenu, PlaylistMenu). It opens beside the
// button that was tapped, over a blurred, dimmed screen.
export function PopupMenu({ anchor, onClose, children }: Props) {
  const blurTarget = useScreenBlurTarget();
  // Where it was opened. Kept while the menu fades out after closing.
  const [shown, setShown] = useState<MenuAnchor | null>(null);
  // Size of the whole screen. Taken from the app's window and not measured
  // inside the Modal: Android first lays a Modal out with a guessed height
  // (too short) and corrects it a moment later, which made the menu flash in
  // the wrong place before jumping to the right one.
  const screen = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (anchor) {
      setShown(anchor);
      Animated.spring(progress, {
        toValue: 1,
        damping: 18,
        stiffness: 260,
        mass: 0.8,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(progress, {
        toValue: 0,
        duration: 140,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start(({ finished }) => finished && setShown(null));
    }
  }, [anchor, progress]);

  if (!shown) {
    return null;
  }

  // Open upwards when the button is in the lower half of the screen, so the
  // menu always has room. It lines up with the button's right edge.
  const a = shown;
  const openUp = a.y + a.height / 2 > screen.height / 2;
  // A button on the left has no room for that: there it lines up on the left.
  const right = Math.max(EDGE, screen.width - (a.x + a.width));
  const onLeft = right + MENU_WIDTH + EDGE > screen.width;
  const side = onLeft ? 'left' : 'right';
  const position = {
    ...(onLeft ? { left: Math.max(EDGE, a.x) } : { right }),
    ...(openUp
      ? { bottom: Math.max(EDGE, screen.height - a.y + GAP) }
      : { top: a.y + a.height + GAP }),
    // Grow out of the corner closest to the button.
    transformOrigin: openUp ? `bottom ${side}` : `top ${side}`,
  } as const;

  const scale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.85, 1],
  });

  return (
    // A Modal draws above everything, including the tab bar.
    // statusBarTranslucent / navigationBarTranslucent let it cover the whole
    // screen, so its coordinates match the ones measureInWindow gives us.
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose} // Android back button
    >
      <View
        // A fixed size, so the Modal's own guess doesn't matter.
        style={{ width: screen.width, height: screen.height }}
      >
        {/* Backdrop: blur + dark tint. Tapping it closes the menu. */}
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: progress }]}>
          <BlurView
            style={StyleSheet.absoluteFill}
            tint="dark"
            intensity={30}
            blurMethod="dimezisBlurView"
            blurTarget={blurTarget}
          />
          <View style={[StyleSheet.absoluteFill, styles.dim]} />
        </Animated.View>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close menu"
        />

        <Animated.View
          style={[
            styles.menu,
            position,
            { opacity: progress, transform: [{ scale }] },
          ]}
        >
          <LinearGradient
            colors={['rgba(255,255,255,0.10)', 'rgba(255,255,255,0)']}
            style={styles.highlight}
            pointerEvents="none"
          />

          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

// The thin line between the parts of a menu.
export const MenuDivider = () => <View style={styles.divider} />;

// A group of rows.
export const MenuList = ({ children }: { children: ReactNode }) => (
  <View style={styles.list}>{children}</View>
);

// One row in the menu. It gets a soft highlight while pressed.
export function MenuItem({
  label,
  icon,
  onPress,
  danger = false,
}: {
  label: string;
  icon: IconName;
  onPress: () => void;
  danger?: boolean;
}) {
  const color = danger ? colors.offline : colors.textPrimary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="menuitem"
      style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
    >
      <MaterialCommunityIcons
        name={icon}
        size={20}
        color={danger ? colors.offline : colors.textSecondary}
      />
      <Text style={[styles.itemLabel, { color }]}>{label}</Text>
    </Pressable>
  );
}

// A question in place of the rows, before something is deleted.
export function MenuQuestion({
  title,
  text,
  action,
  onCancel,
  onConfirm,
}: {
  title: string;
  text: string;
  action: string; // on the red button
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <View style={styles.question}>
      <Text style={styles.questionTitle}>{title}</Text>
      <Text style={styles.questionText}>{text}</Text>
      <View style={styles.buttons}>
        <QuestionButton label="Cancel" onPress={onCancel} />
        <QuestionButton label={action} onPress={onConfirm} danger />
      </View>
    </View>
  );
}

function QuestionButton({
  label,
  onPress,
  danger = false,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.button,
        danger && styles.buttonDanger,
        pressed && styles.pressed,
      ]}
    >
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  question: {
    padding: 14,
  },
  questionTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  questionText: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  buttons: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  button: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  buttonDanger: {
    backgroundColor: colors.remove,
  },
  buttonText: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.6,
  },
  dim: {
    backgroundColor: 'rgba(6, 3, 12, 0.45)',
  },
  menu: {
    position: 'absolute',
    width: MENU_WIDTH,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#1E1036',
    borderWidth: 1,
    borderColor: colors.glassBorder,
    elevation: 16,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
  },
  highlight: {
    ...StyleSheet.absoluteFill,
    height: 60,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  list: {
    padding: 6,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 11,
    borderRadius: 12,
  },
  itemPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  itemLabel: {
    fontSize: 15,
    fontWeight: '500',
    marginLeft: 12,
  },
});
