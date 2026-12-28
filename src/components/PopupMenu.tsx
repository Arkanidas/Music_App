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
  // Beside this button, or 'center' for the middle of the screen: that's for
  // the question before something is deleted. null = closed.
  anchor: MenuAnchor | 'center' | null;
  onClose: () => void;
  children: ReactNode; // the header and the rows; stays while it fades out
};

const MENU_WIDTH = 250;
const GAP = 6; // space between the ⋯ button and the menu
const CLOSE_MS = 140; // how long closing takes
const EDGE = 12; // the menu never gets closer than this to the screen edge

// Opens a page from a menu. iOS can't open a page over the app while the menu
// (a Modal) is still closing, so there it waits until the menu is gone.
export function openFromMenu(open: () => void) {
  if (Platform.OS === 'ios') setTimeout(open, 200);
  else open();
}

// The box every ⋯ menu is in (SongMenu, PlaylistMenu). It opens beside the
// button that was tapped, over a blurred, dimmed screen. When `anchor` changes
// to 'center' the screen stays blurred, and a new box pops up in the middle.
export function PopupMenu({ anchor, onClose, children }: Props) {
  const blurTarget = useScreenBlurTarget();
  // Where it was opened. Kept while the menu fades out after closing.
  const [shown, setShown] = useState<MenuAnchor | 'center' | null>(anchor);
  if (anchor && anchor !== shown) setShown(anchor);
  const isOpen = anchor !== null;
  // Size of the whole screen. Taken from the app's window and not measured
  // inside the Modal: Android first lays a Modal out with a guessed height
  // (too short) and corrects it a moment later, which made the menu flash in
  // the wrong place before jumping to the right one.
  const screen = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: isOpen ? 1 : 0,
      duration: isOpen ? 200 : CLOSE_MS,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => finished && !isOpen && setShown(null));
  }, [isOpen, progress]);

  if (!shown) {
    return null;
  }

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
        // While it fades out, a second tap on "Delete" does nothing.
        pointerEvents={isOpen ? 'auto' : 'none'}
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

        {shown === 'center' ? (
          <CenterBox isOpen={isOpen}>{children}</CenterBox>
        ) : (
          <MenuBox anchor={shown} isOpen={isOpen}>
            {children}
          </MenuBox>
        )}
      </View>
    </Modal>
  );
}

// Goes to 1 with a little bounce when a box appears, and back to 0 when it
// closes. The box is see-through at 0, and slightly smaller.
function usePop(isOpen: boolean) {
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const move = isOpen
      ? Animated.spring(pop, {
          toValue: 1,
          damping: 18,
          stiffness: 260,
          mass: 0.8,
          useNativeDriver: true,
        })
      : Animated.timing(pop, {
          toValue: 0,
          duration: CLOSE_MS,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        });
    move.start();
  }, [isOpen, pop]);
  const scale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] });
  return { opacity: pop, transform: [{ scale }] };
}

// The menu itself, next to its button.
function MenuBox({
  anchor: a,
  isOpen,
  children,
}: {
  anchor: MenuAnchor;
  isOpen: boolean;
  children: ReactNode;
}) {
  const screen = useWindowDimensions();
  const pop = usePop(isOpen);
  // Open upwards when the button is in the lower half of the screen, so the
  // menu always has room. It lines up with the button's right edge.
  const openUp = a.y + a.height / 2 > screen.height / 2;
  const position = {
    right: Math.max(EDGE, screen.width - (a.x + a.width)),
    ...(openUp
      ? { bottom: Math.max(EDGE, screen.height - a.y + GAP) }
      : { top: a.y + a.height + GAP }),
    // Grow out of the corner closest to the button.
    transformOrigin: openUp ? 'bottom right' : 'top right',
  } as const;

  return (
    <Animated.View style={[styles.box, styles.menu, position, pop]}>
      <LinearGradient
        colors={['rgba(255,255,255,0.10)', 'rgba(255,255,255,0)']}
        style={styles.highlight}
        pointerEvents="none"
      />
      {children}
    </Animated.View>
  );
}

// The window in the middle of the screen, in soft purple. The screen behind it
// gets a bit darker than behind a menu.
function CenterBox({
  isOpen,
  children,
}: {
  isOpen: boolean;
  children: ReactNode;
}) {
  const pop = usePop(isOpen);
  return (
    // box-none: a tap beside the window goes through, to the backdrop.
    <View style={styles.center} pointerEvents="box-none">
      <Animated.View
        style={[StyleSheet.absoluteFill, styles.dim, { opacity: pop.opacity }]}
        pointerEvents="none"
      />
      <Animated.View style={[styles.box, styles.window, pop]}>
        <LinearGradient
          colors={['#43207A', '#27124A', '#1A0C33']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        {children}
      </Animated.View>
    </View>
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

// What's in the window that asks before something is deleted. Use it in a
// PopupMenu with anchor 'center'.
export function DeleteQuestion({
  title,
  text,
  action = 'Delete',
  onCancel,
  onConfirm,
}: {
  title: string;
  text: string;
  action?: string; // on the red button
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <>
      <View style={styles.question}>
        <Text style={styles.questionTitle} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.questionText}>{text}</Text>
      </View>
      <View style={styles.buttons}>
        <QuestionButton label="Cancel" onPress={onCancel} />
        <View style={styles.buttonDivider} />
        <QuestionButton label={action} onPress={onConfirm} danger />
      </View>
    </>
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
      style={({ pressed }) => [styles.button, pressed && styles.itemPressed]}
    >
      <Text style={[styles.buttonText, danger && styles.buttonTextDanger]}>
        {label}
      </Text>
    </Pressable>
  );
}

const WINDOW_LINE = 'rgba(196, 181, 253, 0.22)'; // the window's thin lines

const styles = StyleSheet.create({
  question: {
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 18,
  },
  questionTitle: {
    color: colors.textPrimary,
    fontSize: 23,
    fontWeight: '800',
    textAlign: 'center',
  },
  questionText: {
    color: '#CDBDEB',
    fontSize: 14.5,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 6,
  },
  buttons: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderColor: WINDOW_LINE,
  },
  button: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDivider: {
    width: 1,
    backgroundColor: WINDOW_LINE,
  },
  buttonText: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '500',
  },
  buttonTextDanger: {
    color: '#FCA5A5', // the same soft red as "Log out"
    fontWeight: '700',
  },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  window: {
    width: '68%',
    maxWidth: 300,
    borderRadius: 26,
    borderColor: WINDOW_LINE,
  },
  dim: {
    backgroundColor: 'rgba(6, 3, 12, 0.45)',
  },
  menu: {
    position: 'absolute',
    width: MENU_WIDTH,
    borderRadius: 20,
  },
  // What the menu and the window in the middle have in common.
  box: {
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
