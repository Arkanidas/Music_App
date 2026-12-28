import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  CommonActions,
  useFocusEffect,
  useNavigation,
} from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { ReactNode, useCallback, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { logOut } from '../api/session';
import { fetchListeningSeconds } from '../api/stats';
import { PillSwitch } from '../components/PillSwitch';
import { SignalBars } from '../components/SignalBars';
import { APP_VERSION } from '../data/appInfo';
import { useTabBarSpace } from '../navigation/GlassTabBar';
import { addressesOf, useServerStore } from '../store/serverStore';
import { DownloadQuality, useSettingsStore } from '../store/settingsStore';
import { colors } from '../theme/colors';
import { hostOf } from '../utils/address';
import { formatTotalTime } from '../utils/format';
import { pingQuality } from '../utils/ping';

const QUALITY_OPTIONS: { value: DownloadQuality; label: string }[] = [
  { value: 'high', label: 'High · 320 kbps' },
  { value: 'saver', label: 'Saver · 128 kbps' },
];

// The line under "Download quality", explaining the current choice.
const QUALITY_HINT: Record<DownloadQuality, string> = {
  high: 'Best sound, uses more storage',
  saver: 'Smaller files, saves storage',
};

// The Settings tab: the Pi connection, listening time, download quality,
// and logging out. (Sharing is per playlist, in its ⋮ menu.) Every value comes from Navidrome or is
// a choice saved on the phone, so no extra database is needed.
export function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const tabBarSpace = useTabBarSpace();

  const downloadQuality = useSettingsStore(state => state.downloadQuality);
  const setDownloadQuality = useSettingsStore(
    state => state.setDownloadQuality,
  );

  // Total listening time, re-loaded every time the tab is opened, so it
  // includes what was played since last time. null = still loading.
  const [listeningSeconds, setListeningSeconds] = useState<number | null>(null);
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      fetchListeningSeconds()
        .then(seconds => !cancelled && setListeningSeconds(seconds))
        .catch(() => {}); // keep showing the last value if the Pi is offline
      return () => {
        cancelled = true;
      };
    }, []),
  );

  return (
    <ScrollView
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 24, paddingBottom: tabBarSpace + 8 },
      ]}
      showsVerticalScrollIndicator={false}
      // Everything fits on most phones. It only scrolls on a small screen or
      // with large text, and doesn't bounce when there's nothing to scroll.
      alwaysBounceVertical={false}
    >
      <Text style={styles.title}>Settings</Text>

      <ServerCard />

      <SectionTitle>Listening</SectionTitle>
      <Card style={styles.row}>
        <Text style={styles.rowLabel}>Total listening time</Text>
        <Text style={styles.listeningTime}>
          {listeningSeconds === null ? '—' : formatTotalTime(listeningSeconds)}
        </Text>
      </Card>

      <SectionTitle>Downloads</SectionTitle>
      <Card>
        <Text style={styles.rowLabel}>Download quality</Text>
        <Text style={styles.hint}>{QUALITY_HINT[downloadQuality]}</Text>
        <View style={styles.qualitySwitch}>
          <PillSwitch
            variant="accent"
            options={QUALITY_OPTIONS}
            selected={downloadQuality}
            onSelect={setDownloadQuality}
          />
        </View>
      </Card>

      {/* Stops the music, forgets the login and everything of this user on
          the phone, and goes back to the login page. */}
      <Pressable
        onPress={confirmLogOut}
        accessibilityRole="button"
        style={({ pressed }) => [styles.logout, pressed && styles.pressed]}
      >
        <MaterialCommunityIcons name="logout" size={22} color={LOGOUT_COLOR} />
        <Text style={styles.logoutText}>Log out</Text>
      </Pressable>

      <Text style={styles.version}>Version {APP_VERSION}</Text>
    </ScrollView>
  );
}

function confirmLogOut() {
  Alert.alert('Log out?', 'Your music and playlists stay on the Pi.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Log out', style: 'destructive', onPress: logOut },
  ]);
}

// ─── The Pi connection card ────────────────────────────────────────────────
// Name and address on the left; signal bars, ping time and a verdict on the
// right. The ping is measured by useServerPing (started in App.tsx). Tap it to
// change the Pi's addresses.
function ServerCard() {
  const server = useServerStore(state => state.server);
  const pingMs = useServerStore(state => state.pingMs);
  const checking = pingMs === undefined; // no answer yet since start-up
  const quality = pingQuality(pingMs ?? null);
  const navigation = useNavigation();
  const isAway = !!server && server.address === addressesOf(server).away;

  return (
    <Pressable
      onPress={() => navigation.dispatch(CommonActions.navigate('Connection'))}
      accessibilityRole="button"
      accessibilityLabel="Connection to the Pi"
      style={({ pressed }) => pressed && styles.pressed}
    >
      <LinearGradient
        colors={['rgba(124, 58, 237, 0.32)', 'rgba(124, 58, 237, 0.12)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.serverCard}
      >
        <View style={styles.serverIcon}>
          <MaterialCommunityIcons
            name="server"
            size={24}
            color={colors.textPrimary}
          />
        </View>
        <View style={styles.serverText}>
          <Text style={styles.serverName} numberOfLines={1}>
            {server?.name}
          </Text>
          <Text style={styles.serverAddress} numberOfLines={1}>
            {isAway ? 'Away' : 'Home'} · {hostOf(server?.address ?? '')}
          </Text>
        </View>
        <View style={styles.ping}>
          <View style={styles.pingTop}>
            <SignalBars
              lit={checking ? 0 : quality.bars}
              color={quality.color}
            />
            <Text style={styles.pingMs}>
              {pingMs == null ? '—' : `${pingMs} ms`}
            </Text>
          </View>
          <Text
            style={[
              styles.pingLabel,
              { color: checking ? colors.textSecondary : quality.color },
            ]}
          >
            {checking ? 'Checking…' : quality.label}
          </Text>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

// ─── Small building blocks ─────────────────────────────────────────────────
// "LISTENING", "DOWNLOADS", … above each card.
function SectionTitle({ children }: { children: string }) {
  return <Text style={styles.sectionTitle}>{children.toUpperCase()}</Text>;
}

// A rounded dark glass box around one setting.
function Card({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const LOGOUT_COLOR = '#FCA5A5'; // soft red: noticeable, but not alarming

const MONOSPACE = Platform.select({ ios: 'Menlo', default: 'monospace' });

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 36,
    fontWeight: '800',
    marginLeft: 4,
    marginBottom: 20,
  },
  pressed: {
    opacity: 0.7,
  },

  // Server card
  serverCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: 'rgba(168, 85, 247, 0.35)',
  },
  serverIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  serverText: {
    flex: 1,
    marginLeft: 12,
  },
  serverName: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
  },
  serverAddress: {
    color: colors.textSecondary,
    fontSize: 13,
    fontFamily: MONOSPACE,
    marginTop: 3,
  },
  ping: {
    alignItems: 'flex-end',
  },
  pingTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pingMs: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  pingLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },

  // Sections and cards
  sectionTitle: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 2.5,
    marginTop: 26,
    marginBottom: 10,
    marginLeft: 6,
  },
  card: {
    padding: 16,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowLabel: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '500',
  },
  hint: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  listeningTime: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  qualitySwitch: {
    marginTop: 14,
  },

  // Log out + version
  logout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 52,
    marginTop: 26,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: 'rgba(252, 165, 165, 0.35)',
    backgroundColor: 'rgba(252, 165, 165, 0.05)',
  },
  logoutText: {
    color: LOGOUT_COLOR,
    fontSize: 16,
    fontWeight: '700',
  },
  version: {
    color: colors.textSecondary,
    opacity: 0.8,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 16,
  },
});
