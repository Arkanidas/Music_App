import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';
import { withAlpha } from '../utils/color';

type Props = {
  title: string;
  action: string; // the text on the purple button, e.g. "Add"
  enabled: boolean; // whether that button can be tapped
  onAction: () => void;
  onCancel: () => void;
  children: ReactNode;
};

const SIDE = 16;

// The frame of a page you finish or cancel (New playlist, Edit playlist, Add
// songs): the purple background and a bar with Cancel, a title and a button.
export function FormPage({
  title,
  action,
  enabled,
  onAction,
  onCancel,
  children,
}: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      <LinearGradient
        colors={[colors.backgroundTop, colors.background]}
        locations={[0, 0.45]}
        style={StyleSheet.absoluteFill}
      />

      {/* ── Top bar: Cancel, the title, the purple button ── */}
      <View style={styles.topBar}>
        <View style={styles.topBarSide}>
          <Pressable
            onPress={onCancel}
            hitSlop={12}
            accessibilityRole="button"
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Text style={styles.cancel}>Cancel</Text>
          </Pressable>
        </View>
        <Text style={styles.heading}>{title}</Text>
        <View style={[styles.topBarSide, styles.topBarRight]}>
          <ActionButton label={action} enabled={enabled} onPress={onAction} />
        </View>
      </View>

      {children}
    </View>
  );
}

// The purple button at the top right. Grey while there's nothing to save.
function ActionButton({
  label,
  enabled,
  onPress,
}: {
  label: string;
  enabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!enabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityState={{ disabled: !enabled }}
      style={({ pressed }) => [
        styles.add,
        enabled && styles.addOn,
        pressed && styles.pressed,
      ]}
    >
      {enabled && (
        <LinearGradient
          colors={[colors.accent, '#7C3AED']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, styles.addFill]}
        />
      )}
      <Text style={[styles.addText, !enabled && styles.addTextOff]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },
  pressed: {
    opacity: 0.6,
  },
  // Top bar
  topBar: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SIDE,
  },
  // Both sides are equally wide, so the title is exactly centred.
  topBarSide: {
    flex: 1,
    alignItems: 'flex-start',
  },
  topBarRight: {
    alignItems: 'flex-end',
  },
  cancel: {
    color: colors.accentLight,
    fontSize: 16,
  },
  heading: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
  },
  add: {
    height: 38,
    paddingHorizontal: 20,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  addOn: {
    boxShadow: `0 4px 16px ${withAlpha(colors.accent, 0.45)}`,
  },
  addFill: {
    borderRadius: 19,
  },
  addText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  addTextOff: {
    color: colors.searchPlaceholder,
  },
});
