import { useState } from 'react';
import { StyleProp, StyleSheet, Text, TextStyle } from 'react-native';
import { useOpenArtist } from '../hooks/useOpenArtist';

type Props = {
  artistId: string;
  name: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  // True when it sits inside another <Text> (e.g. "Song · Luna Okafor").
  nested?: boolean;
  onOpen?: () => void; // called first, e.g. to close a menu
};

// An artist's name that opens their page when tapped, like on Spotify.
// It underlines while pressed. Inside a tappable row, the name wins: a tap
// on the name opens the artist, a tap anywhere else on the row does what
// the row does.
export function ArtistLink({
  artistId,
  name,
  style,
  numberOfLines,
  nested = false,
  onOpen,
}: Props) {
  const openArtist = useOpenArtist();
  const [pressed, setPressed] = useState(false);
  return (
    <Text
      style={[style, !nested && styles.block, pressed && styles.pressed]}
      numberOfLines={numberOfLines}
      onPress={() => {
        onOpen?.();
        openArtist(artistId);
      }}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      suppressHighlighting
      accessibilityRole="link"
      accessibilityHint="Opens the artist's page"
    >
      {name}
    </Text>
  );
}

const styles = StyleSheet.create({
  // Only as wide as the name, so the rest of the row stays the row's.
  block: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  pressed: {
    textDecorationLine: 'underline',
  },
});
