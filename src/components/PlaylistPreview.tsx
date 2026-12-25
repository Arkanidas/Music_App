import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { username } from '../api/library';
import { findIcon } from '../data/coverOptions';
import { colors } from '../theme/colors';
import { withAlpha } from '../utils/color';
import { CoverPreview } from './CoverPreview';

const COVER = 92;

// How the playlist will look. The whole card is lit in the cover's colour.
export function PlaylistPreview({
  name,
  songCount,
  background,
  iconId,
}: {
  name: string;
  songCount: number;
  background: string;
  iconId: string;
}) {
  return (
    <View style={[styles.preview, { borderColor: withAlpha(background, 0.5) }]}>
      <LinearGradient
        colors={[withAlpha(background, 0.45), withAlpha(background, 0.08)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          styles.glow,
          { boxShadow: `0 6px 22px ${withAlpha(background, 0.5)}` },
        ]}
      >
        <CoverPreview
          size={COVER}
          radius={COVER * 0.24}
          background={background}
          icon={findIcon(iconId)}
          fallback={null}
        />
      </View>
      <View style={styles.previewText}>
        <Text style={styles.previewLabel}>Preview</Text>
        <Text
          style={[styles.previewName, !name && styles.previewNameEmpty]}
          numberOfLines={1}
        >
          {name || 'Your playlist'}
        </Text>
        <Text style={styles.previewDetail} numberOfLines={1}>
          Playlist · {songCount} {songCount === 1 ? 'song' : 'songs'} · by{' '}
          {username()}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Preview card
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderRadius: 28,
    borderWidth: 1,
    overflow: 'hidden',
  },
  glow: {
    borderRadius: COVER * 0.24,
  },
  previewText: {
    flex: 1,
    marginLeft: 16,
  },
  previewLabel: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  previewName: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    marginTop: 4,
  },
  previewNameEmpty: {
    opacity: 0.45,
  },
  previewDetail: {
    color: colors.accentLight,
    fontSize: 13,
    marginTop: 4,
  },
});
