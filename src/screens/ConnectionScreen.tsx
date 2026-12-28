import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { ReactNode, useEffect, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { answers, saveAddresses } from '../api/server';
import { Field } from '../components/Field';
import { FormPage } from '../components/FormPage';
import { addressesOf, useServerStore } from '../store/serverStore';
import { colors } from '../theme/colors';
import { cleanAddress, hostOf, isSafe } from '../utils/address';

// Where the app can find the Pi: at home, and from anywhere else. Opened from
// the Pi's card in Settings. The app uses whichever address answers, so you
// never have to switch yourself.
export function ConnectionScreen() {
  const navigation = useNavigation();
  const [before] = useState(() => {
    const { server } = useServerStore.getState();
    return server ? addressesOf(server) : { home: '', away: null };
  });
  const [home, setHome] = useState(before.home);
  const [away, setAway] = useState(before.away ?? '');

  const save = () => {
    Keyboard.dismiss();
    saveAddresses({
      home: cleanAddress(home),
      away: cleanAddress(away) || null,
    });
    navigation.goBack();
  };

  return (
    <FormPage
      title="Connection"
      action="Save"
      enabled={!!home.trim() && [home, away].every(isAllowed)}
      onAction={save}
      onCancel={navigation.goBack}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.label}>At home</Text>
          <Field
            icon="home-outline"
            label="192.168.0.37"
            value={home}
            onChangeText={setHome}
            keyboardType="url"
          />
          <Status address={home} />

          <Text style={styles.label}>Away from home</Text>
          <Field
            icon="earth"
            label="The Pi's Tailscale address"
            value={away}
            onChangeText={setAway}
            keyboardType="url"
          />
          <Status address={away} />

          <Text style={styles.hint}>
            The app uses the address that answers, so it switches by itself when
            you leave or come home. For the second one, Tailscale has to be
            installed on the Pi and turned on on this phone.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </FormPage>
  );
}

// Empty is fine too: the second address is optional.
const isAllowed = (address: string) =>
  !address.trim() || isSafe(cleanAddress(address));

const TYPING_MS = 600; // wait until you've stopped typing

// The line under a field: does a Navidrome answer at that address right now?
function Status({ address }: { address: string }) {
  const clean = cleanAddress(address);
  const [result, setResult] = useState<{ address: string; ok: boolean }>();
  useEffect(() => {
    if (!clean) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const ok = await answers(clean);
      if (!cancelled) setResult({ address: clean, ok });
    }, TYPING_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [clean]);

  if (!clean) return <Line>Not set: the app only works at home</Line>;
  if (!isSafe(clean)) {
    return (
      <Line icon="alert-outline" color={colors.offline}>
        Not safe: others could read your login on the way. Use an address that
        starts with https://, or Tailscale.
      </Line>
    );
  }
  if (result?.address !== clean) return <Line>Checking…</Line>;
  return result.ok ? (
    <Line icon="check-circle-outline" color={colors.online}>
      Your Pi answers at {hostOf(clean)}
    </Line>
  ) : (
    <Line icon="close-circle-outline">No answer from here right now</Line>
  );
}

function Line({
  icon,
  color = colors.textSecondary,
  children,
}: {
  icon?: 'alert-outline' | 'check-circle-outline' | 'close-circle-outline';
  color?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.line}>
      {icon && <MaterialCommunityIcons name={icon} size={16} color={color} />}
      <Text style={[styles.lineText, { color }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  content: {
    padding: 16,
  },
  label: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginLeft: 4,
    marginBottom: 10,
  },
  line: {
    flexDirection: 'row',
    gap: 6,
    marginLeft: 4,
    marginTop: -2,
    marginBottom: 28,
  },
  lineText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  hint: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    marginHorizontal: 4,
  },
});
