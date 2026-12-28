import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { PlaylistWithSongs } from '../api/library';
import { downloadPlaylist, removeDownload } from '../downloads/downloader';
import { usePlaylistDownload } from '../store/downloadsStore';
import { useServerStore } from '../store/serverStore';
import { useToastStore } from '../store/toastStore';
import { colors } from '../theme/colors';
import { DeleteQuestion, PopupMenu } from './PopupMenu';

const SIZE = 28;
const STROKE = 2.3;
const RADIUS = 10.5;
const LENGTH = 2 * Math.PI * RADIUS; // all the way round
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// The download button of a playlist: an arrow in a ring.
//  • Grey: not downloaded. Tap to start.
//  • The ring fills up with violet, clockwise from the top, as the songs come
//    in. It's full when all of them are on the phone.
//  • Tapping it again asks whether to stop, or to delete the download.
export function DownloadButton({ playlist }: { playlist: PlaylistWithSongs }) {
  const progress = usePlaylistDownload(playlist.id); // null = not downloaded
  const [asking, setAsking] = useState(false);
  const started = progress !== null;
  const done = progress === 1;

  // The ring glides to each new value, so it fills slowly and not in jumps.
  const shown = useRef(new Animated.Value(progress ?? 0)).current;
  useEffect(() => {
    Animated.timing(shown, {
      toValue: progress ?? 0,
      duration: 600,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false, // the native driver can't animate SVG lines
    }).start();
  }, [progress, shown]);

  const onPress = () => {
    if (started) {
      setAsking(true);
    } else if (useServerStore.getState().pingMs === null) {
      useToastStore.getState().showToast({
        name: playlist.name,
        message: "can't be downloaded: the Pi is offline",
      });
    } else {
      downloadPlaylist(playlist);
    }
  };

  const label = done
    ? 'Downloaded'
    : started
    ? `Downloading, ${Math.round(progress * 100)} percent`
    : 'Download';
  const ring = {
    cx: SIZE / 2,
    cy: SIZE / 2,
    r: RADIUS,
    strokeWidth: STROKE,
    fill: 'none',
  };

  return (
    <>
      <Pressable
        onPress={onPress}
        disabled={playlist.songs.length === 0 && !started}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
          <Circle
            {...ring}
            stroke={colors.textSecondary}
            strokeOpacity={started ? 0.3 : 1}
          />
          {/* One dash as long as the whole circle, pushed back by the part
              that's still to come (like ProgressRing). */}
          {started && (
            <AnimatedCircle
              {...ring}
              stroke={colors.accent}
              strokeDasharray={[LENGTH, LENGTH]}
              strokeDashoffset={shown.interpolate({
                inputRange: [0, 1],
                outputRange: [LENGTH, 0],
              })}
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            />
          )}
        </Svg>
        <MaterialCommunityIcons
          name="arrow-down"
          size={15}
          color={done ? colors.accent : colors.textSecondary}
        />
      </Pressable>

      <PopupMenu
        anchor={asking ? 'center' : null}
        onClose={() => setAsking(false)}
      >
        <DeleteQuestion
          title={done ? 'Delete download?' : 'Stop downloading?'}
          text={
            done
              ? `“${playlist.name}” will be removed from this phone. It stays on your Pi.`
              : 'The songs saved so far will be removed from this phone.'
          }
          action={done ? 'Delete' : 'Stop'}
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            removeDownload(playlist.id);
          }}
        />
      </PopupMenu>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    width: SIZE,
    height: SIZE,
    marginRight: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
