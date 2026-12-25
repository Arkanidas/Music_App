import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ComponentProps, ComponentRef, useRef } from 'react';
import { Pressable, StyleSheet, TextInput } from 'react-native';
import { colors } from '../theme/colors';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
const MAX_LENGTH = 100;

// A text field with an icon on the left, and an ✕ to empty it once it has text.
export function IconInput({
  icon,
  label,
  placeholder,
  value,
  onChange,
}: {
  icon: IconName;
  label: string; // read out by screen readers
  placeholder: string;
  value: string;
  onChange: (text: string) => void;
}) {
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  return (
    // Tapping anywhere in the box starts typing, not just on the text.
    <Pressable
      style={styles.inputBox}
      onPress={() => field.current?.focus()}
      accessible={false}
    >
      <MaterialCommunityIcons
        name={icon}
        size={22}
        color={colors.accentLight}
      />
      <TextInput
        ref={field}
        style={styles.input}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.searchPlaceholder}
        accessibilityLabel={label}
        maxLength={MAX_LENGTH}
        returnKeyType="done"
        selectionColor={colors.accent}
      />
      {value.length > 0 && (
        <Pressable
          onPress={() => onChange('')}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Clear"
        >
          <MaterialCommunityIcons
            name="close-circle"
            size={20}
            color={colors.textSecondary}
          />
        </Pressable>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Name field
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    marginVertical: 16,
    paddingHorizontal: 16,
    gap: 12,
    borderRadius: 20,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: 'rgba(196, 181, 253, 0.35)',
  },
  input: {
    flex: 1,
    color: colors.textPrimary,
    fontSize: 17,
    paddingVertical: 0, // Android adds padding by default
  },
});
