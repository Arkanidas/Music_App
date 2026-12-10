import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';

type Props = {
  name: string; // shown big under the greeting, and its first letter in the avatar
  isServerOnline: boolean; // can the app reach the Raspberry Pi?
};

// "Good morning / afternoon / evening / night", based on the phone's clock.
function greetingForHour(hour: number): string {
  if (hour < 5) return 'Good night';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

// The top of the Home screen: greeting and name on the left,
// Pi status and profile picture on the right.
export function HomeHeader({ name, isServerOnline }: Props) {
  const greeting = greetingForHour(new Date().getHours());

  return (
    <View style={styles.container}>
      <View style={styles.texts}>
        <Text style={styles.greeting}>{greeting}</Text>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
      </View>

      <View style={styles.right}>
        {/* Glass pill with a coloured dot: green = online, red = offline. */}
        <View style={styles.statusPill}>
          <View
            style={[
              styles.dot,
              {
                backgroundColor: isServerOnline ? colors.online : colors.offline,
              },
            ]}
          />
          <Text style={styles.statusText}>
            {isServerOnline ? 'Pi online' : 'Pi offline'}
          </Text>
        </View>

        {/* Profile picture. Until there is a real photo, a purple gradient
            circle with the first letter of the name. */}
        <LinearGradient
          colors={[colors.accent, colors.accentDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.avatar}
        >
          <Text style={styles.avatarLetter}>{name.charAt(0).toUpperCase()}</Text>
        </LinearGradient>
      </View>
    </View>
  );
}

const AVATAR_SIZE = 48;

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  texts: {
    flex: 1, // takes the free space, so a long name doesn't push the avatar off
    marginRight: 12,
  },
  greeting: {
    color: colors.textSecondary,
    fontSize: 15,
    fontWeight: '500',
  },
  name: {
    color: colors.textPrimary,
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.5, // slightly tighter letters, like iOS large titles
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 7,
  },
  statusText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
});
