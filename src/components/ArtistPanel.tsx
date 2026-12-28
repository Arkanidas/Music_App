import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AboutArtist, useAboutArtist } from '../hooks/useAboutArtist';
import { colors } from '../theme/colors';
import { ArtistPhoto } from './ArtistPhoto';

const HEADER = 54; // the name and the line under it, in pixels
const FADE = { start: 12, end: 32 }; // in pixels

type Props = {
  name: string;
  artistId?: string; // without it only the name is known
};

// The Artist panel of the player: who's playing, plain text on the page's own
// background. The photo, name, numbers and genres stay in place; only the biography
// under them scrolls.
export function ArtistPanel({ name, artistId }: Props) {
  const { facts, info, loading } = useAboutArtist(artistId);
  // The photo is exactly as high as the text beside it, also when that needs
  // an extra line.
  const [photoSize, setPhotoSize] = useState(HEADER);
  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <View style={[styles.photo, { width: photoSize, height: photoSize }]}>
          <ArtistPhoto name={name} image={info?.image ?? null} />
        </View>
        <View
          style={styles.headerText}
          onLayout={e => setPhotoSize(e.nativeEvent.layout.height)}
        >
          <Text style={styles.name} numberOfLines={2}>
            {name}
          </Text>
          {facts && <Text style={styles.facts}>{describe(facts)}</Text>}
        </View>
      </View>
      {facts && facts.genres.length > 0 && (
        <View style={styles.genres}>
          {facts.genres.map(genre => (
            <Text key={genre} style={styles.genre}>
              {genre}
            </Text>
          ))}
        </View>
      )}
      <ScrollView
        key={artistId} // another artist: back to the top
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        fadingEdgeLength={FADE} // text fades out at the edges (Android)
      >
        <Text style={styles.bio}>
          {info?.bio ||
            (loading ? 'Finding the biography…' : 'No biography found.')}
        </Text>
      </ScrollView>
    </View>
  );
}

// "34 songs on your Pi · 4 releases · played 12 times"
function describe({
  songs,
  releases,
  plays,
}: NonNullable<AboutArtist['facts']>) {
  const count = (n: number, word: string) =>
    `${n} ${word}${n === 1 ? '' : 's'}`;
  return [
    `${count(songs, 'song')} on your Pi`,
    count(releases, 'release'),
    ...(plays > 0 ? [`played ${count(plays, 'time')}`] : []),
  ].join(' · ');
}

const styles = StyleSheet.create({
  panel: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  photo: {
    borderRadius: 12,
    overflow: 'hidden', // cuts the photo to the rounded corners
  },
  headerText: {
    flex: 1,
    minHeight: HEADER, // the numbers come a moment later than the name
  },
  name: {
    color: colors.white,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
  },
  facts: {
    color: colors.white,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '600',
    marginTop: 4,
  },
  genres: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
  },
  genre: {
    color: colors.white,
    fontSize: 13.5,
    fontWeight: '600',
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 13,
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  // Takes the room that's left, and ends a little above the icons.
  scroll: {
    flex: 1,
    marginTop: 8,
    marginBottom: 6,
  },
  // As much room as the fade, so the first and last line aren't faded too.
  scrollContent: {
    paddingTop: FADE.start,
    paddingBottom: FADE.end,
  },
  bio: {
    color: colors.white,
    fontSize: 17,
    lineHeight: 25,
  },
});
