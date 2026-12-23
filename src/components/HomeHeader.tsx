import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { RetryButton } from './RetryButton';

type Props = {
  name: string; // shown big under the greeting
  isServerOnline: boolean; // can the app reach the Raspberry Pi?
  onRetry: () => Promise<unknown>; // tries to reach the Pi again
};

// "Good morning / afternoon / evening / night", based on the phone's clock.
function greetingForHour(hour: number): string {
  if (hour < 5) return 'Good night';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

// The top of the Home screen: greeting and name on the left,
// Pi status on the right.
export function HomeHeader({ name, isServerOnline, onRetry }: Props) {
  const greeting = greetingForHour(new Date().getHours());

  return (
    <View style={styles.container}>
      <View style={styles.texts}>
        <Text style={styles.greeting}>{greeting}</Text>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
      </View>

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
        {/* Only when it's needed: an arrow to try to connect again. */}
        {!isServerOnline && (
          <View style={styles.retry}>
            <RetryButton
              onRetry={onRetry}
              accessibilityLabel="Try to connect to the Pi again"
            />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  texts: {
    flex: 1, // takes the free space, so a long name doesn't push the status off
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
  retry: {
    marginLeft: 8,
    marginRight: -4, // the round icon needs less space to the edge than text
  },
  statusText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
});
