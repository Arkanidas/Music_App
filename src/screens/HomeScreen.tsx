import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/colors';

export function HomeScreen() {
  // What the user has typed. Later this will filter songs, albums and artists.
  const [query, setQuery] = useState('');

  // The app draws behind the status bar, so push the content down
  // by the status bar's height so the clock doesn't cover the heading.
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
      <Text style={styles.heading}>Search</Text>

      {/* The white search box: an icon and a text field side by side */}
      <View style={styles.searchBox}>
        <MaterialCommunityIcons
          name="magnify"
          size={24}
          color={colors.searchText}
        />
        <TextInput
          style={styles.input}
          value={query} // the field always shows what is in state…
          onChangeText={setQuery} // …and each keystroke updates the state
          placeholder="Search songs"
          placeholderTextColor={colors.searchPlaceholder}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search" // shows "Search" on the keyboard's enter key
          clearButtonMode="while-editing" // iOS only: shows an ⓧ to clear the text
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 16,
  },
  heading: {
    color: colors.textPrimary,
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 16,
  },
  searchBox: {
    flexDirection: 'row', // icon and input next to each other
    alignItems: 'center',
    backgroundColor: colors.searchBackground,
    borderRadius: 6,
    height: 48,
    paddingHorizontal: 12,
  },
  input: {
    flex: 1, // take all the space left after the icon
    marginLeft: 8,
    color: colors.searchText,
    fontSize: 16,
    fontWeight: '600',
    paddingVertical: 0, // Android adds padding by default; remove it to keep the text centred
  },
});
