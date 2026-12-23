import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ComponentProps, ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { logIn } from '../api/session';
import { colors } from '../theme/colors';

// The Pi's address on the home network, filled in to save typing.
const DEFAULT_ADDRESS = 'http://192.168.0.37:4533';

// Shown instead of the whole app until the user is logged in to Navidrome.
// It uses the same username and password as Navidrome's own web page. After
// a good login the server store changes, and RootStack swaps this page for
// the app by itself.
export function LoginScreen() {
  const insets = useSafeAreaInsets();
  const [address, setAddress] = useState(DEFAULT_ADDRESS);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // So "next" on the keyboard can jump to the following field.
  const usernameField = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordField = useRef<ComponentRef<typeof TextInput>>(null);

  const ready = !!address.trim() && !!username.trim() && !!password && !busy;

  const submit = async () => {
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      await logIn(address, username, password);
      // This page is gone now, so there's nothing left to update.
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };

  return (
    // Moves the form up when the keyboard opens.
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <LinearGradient
        colors={['#3B1A78', colors.backgroundTop, colors.background]}
        locations={[0, 0.35, 0.8]}
        style={StyleSheet.absoluteFill}
      />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.logo}>
          <LinearGradient
            colors={['#C084FC', colors.accentDeep]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <MaterialCommunityIcons
            name="music-note"
            size={40}
            color={colors.textPrimary}
          />
        </View>
        <Text style={styles.title}>Connect to your Pi</Text>
        <Text style={styles.hint}>
          Log in with your Navidrome username and password.
        </Text>

        <Field
          icon="server"
          label="Address"
          value={address}
          onChangeText={setAddress}
          keyboardType="url"
          returnKeyType="next"
          onSubmitEditing={() => usernameField.current?.focus()}
        />
        <Field
          icon="account-outline"
          label="Username"
          inputRef={usernameField}
          value={username}
          onChangeText={setUsername}
          autoComplete="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordField.current?.focus()}
        />
        <Field
          icon="lock-outline"
          label="Password"
          inputRef={passwordField}
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          autoComplete="current-password"
          returnKeyType="go"
          onSubmitEditing={submit}
        >
          <Pressable
            onPress={() => setShowPassword(shown => !shown)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={
              showPassword ? 'Hide password' : 'Show password'
            }
          >
            <MaterialCommunityIcons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={22}
              color={colors.textSecondary}
            />
          </Pressable>
        </Field>

        {error && <Text style={styles.error}>{error}</Text>}

        <Pressable
          onPress={submit}
          disabled={!ready}
          accessibilityRole="button"
          accessibilityState={{ disabled: !ready, busy }}
          style={({ pressed }) => [
            styles.button,
            !ready && !busy && styles.buttonOff,
            pressed && styles.pressed,
          ]}
        >
          <LinearGradient
            colors={[colors.accent, colors.accentDeep]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          {busy ? (
            <ActivityIndicator color={colors.textPrimary} />
          ) : (
            <Text style={styles.buttonText}>Log in</Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// One text field: an icon, the input, and room for a button on the right.
function Field({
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
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  logo: {
    alignSelf: 'center',
    width: 84,
    height: 84,
    borderRadius: 26,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
  },
  hint: {
    color: colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 28,
  },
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
  error: {
    color: colors.offline,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 4,
    marginBottom: 4,
  },
  button: {
    height: 56,
    borderRadius: 28,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  buttonOff: {
    opacity: 0.45,
  },
  buttonText: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.8,
  },
});
