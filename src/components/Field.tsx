import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ComponentProps } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { colors } from '../theme/colors';

// One text field: an icon, the input, and room for a button on the right.
export function Field({
  icon,
  label,
  inputRef,
  children,
  ...input
}: ComponentProps<typeof TextInput> & {
  icon: ComponentProps<typeof MaterialCommunityIcons>['name'];
  label: string;
  inputRef?: ComponentProps<typeof TextInput>['ref'];
}) {
  return (
    <View style={styles.field}>
      <MaterialCommunityIcons
        name={icon}
        size={22}
        color={colors.accentLight}
      />
      <TextInput
        ref={inputRef}
        style={styles.input}
        placeholder={label}
        accessibilityLabel={label}
        placeholderTextColor={colors.searchPlaceholder}
        selectionColor={colors.accent}
        autoCapitalize="none"
        autoCorrect={false}
        submitBehavior="submit" // keeps the keyboard open between fields
        {...input}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 56,
    paddingHorizontal: 16,
    marginBottom: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    backgroundColor: colors.searchBackground,
  },
  input: {
    flex: 1,
    height: '100%',
    color: colors.textPrimary,
    fontSize: 16,
  },
});
