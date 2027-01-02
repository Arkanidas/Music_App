import * as Haptics from 'expo-haptics';
import {
  ComponentRef,
  ReactElement,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Easing,
  FlatList,
  GestureResponderEvent,
  PanResponder,
  StyleSheet,
  View,
} from 'react-native';
import { colors } from '../theme/colors';
import { Song } from '../types/music';
import { QueueRow, ROW_HEIGHT } from './QueueRow';
import { SwipeToRemove } from './SwipeToRemove';

// How long the handle must be held before the row can be dragged.
const HOLD_MS = 400;
// Moving the finger more than this during the hold cancels it.
const HOLD_SLOP = 10;
// When the dragged row gets this close to the top or bottom of the list,
// the list starts scrolling by itself, faster the closer you get.
const AUTOSCROLL_EDGE = 70;
const AUTOSCROLL_MAX_SPEED = 12; // pixels per frame

type Props = {
  songs: Song[];
  currentId?: string; // the song that's playing, if it's from the queue
  onPlay: (songId: string) => void; // tapped
  onMove: (from: number, to: number) => void;
  onRemove: (songId: string) => void; // swiped away to the right
  bottomInset: number; // space hidden behind the tab bar
  ListEmptyComponent?: ReactElement;
};

// The queue list with hold-to-drag reordering, like Spotify:
// hold the six dots for half a second → the row lifts and highlights →
// drag it up or down → the other rows slide out of the way → let go.
// Swiping a row to the right removes the song (see SwipeToRemove.tsx).
//
// The dragged song is drawn on its own layer above the list, placed directly
// by the finger. Its row in the list is only made invisible. So however the
// list scrolls underneath, the song can't be left behind or hidden by it.
export function QueueList({
  songs,
  currentId,
  onPlay,
  onMove,
  onRemove,
  bottomInset,
  ListEmptyComponent,
}: Props) {
  const listRef = useRef<FlatList<Song>>(null);

  // ── State that changes what is drawn ──
  // Songs are remembered by id, not by their place in the list: the place
  // changes when the queue does, even in the middle of a drag.
  const [holdingId, setHoldingId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  // The list has scrolled far from where the drag started.
  const [farAway, setFarAway] = useState(false);

  // ── Animated values ──
  // Where the dragged song is: pixels below the top of the visible list.
  const dragY = useRef(new Animated.Value(0)).current;
  // 0 → 1 as the row lifts (highlight + slightly bigger).
  const lift = useRef(new Animated.Value(0)).current;
  // Every other row's slide offset (0, one row up, or one row down).
  const offsets = useRef(new Map<string, Animated.Value>()).current;
  const offsetFor = (id: string) => {
    let value = offsets.get(id);
    if (!value) {
      value = new Animated.Value(0);
      offsets.set(id, value);
    }
    return value;
  };

  // ── Values the touch handlers read. Refs, not state, because the
  // handlers are created once and must always see the latest numbers. ──
  const drag = useRef({
    id: '', // the dragged song
    from: -1, // its place in the list
    hover: -1, // where it would land if released now
    active: false,
    holdTimer: null as ReturnType<typeof setTimeout> | null,
    lastDy: 0, // finger movement since the touch started
    lastMoveY: 0, // finger position on screen
    startTop: 0, // where the row was in the visible list when touched
    scrollAtStart: 0,
    targets: new Map<string, number>(), // each row's current slide target
    frame: 0, // the auto-scroll animation frame
  }).current;
  const scroll = useRef({
    offset: 0,
    viewHeight: 0,
    windowTop: 0,
  }).current;
  const songsRef = useRef(songs);
  songsRef.current = songs;
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const insetRef = useRef(bottomInset);
  insetRef.current = bottomInset;
  const listViewRef = useRef<ComponentRef<typeof View>>(null);
  const needsReset = useRef(false);
  // Songs that were swiped away and are still disappearing.
  const removing = useRef(new Set<string>()).current;

  // ── The drag logic ──

  // Where the dragged song belongs now: beside the finger, but always inside
  // the visible part of the list. So not above its top edge, not behind the
  // tab bar, and not past the last place. If the finger goes further, the
  // song waits at the edge while the list auto-scrolls underneath it.
  const topForFinger = () => {
    const lastPlace =
      (songsRef.current.length - 1) * ROW_HEIGHT - scroll.offset;
    const aboveTabBar = scroll.viewHeight - insetRef.current - ROW_HEIGHT;
    const lowest = Math.max(0, Math.min(lastPlace, aboveTabBar));
    return Math.max(0, Math.min(lowest, drag.startTop + drag.lastDy));
  };

  // Puts the dragged song there and slides the others aside.
  const update = () => {
    const last = songsRef.current.length - 1;
    const top = topForFinger();
    dragY.setValue(top);

    // The place in the queue that's under the song now.
    const hover = Math.max(
      0,
      Math.min(last, Math.round((top + scroll.offset) / ROW_HEIGHT)),
    );
    if (hover === drag.hover) {
      return;
    }
    drag.hover = hover;

    // Rows between the start and the hover position move one place towards
    // the start, to make a gap where the dragged row will land.
    songsRef.current.forEach((song, i) => {
      if (i === drag.from) return;
      let target = 0;
      if (drag.from < i && i <= hover) target = -ROW_HEIGHT;
      if (hover <= i && i < drag.from) target = ROW_HEIGHT;
      if (drag.targets.get(song.id) !== target) {
        drag.targets.set(song.id, target);
        Animated.timing(offsetFor(song.id), {
          toValue: target,
          duration: 160,
          easing: Easing.out(Easing.quad),
          useNativeDriver: false,
        }).start();
      }
    });
  };

  // The furthest the list can scroll with the songs it has now.
  // Counted from the songs, not measured, so it's never out of date.
  const maxScroll = () =>
    Math.max(
      0,
      songsRef.current.length * ROW_HEIGHT +
        insetRef.current -
        scroll.viewHeight,
    );

  // When the queue gets shorter while the list is scrolled down, the list
  // can be left scrolled past its own end, with the songs out of sight.
  // This moves the list back to its real end.
  const stayInsideList = () => {
    const max = maxScroll();
    if (scroll.offset <= max) return;
    scroll.offset = max;
    listRef.current?.scrollToOffset({ offset: max, animated: false });
  };

  // A song was swiped away. Its row closes, so the list gets one row shorter.
  // When it's scrolled to the end, scroll along with that.
  const startRemoving = (id: string) => {
    removing.add(id);
    const max = Math.max(0, maxScroll() - removing.size * ROW_HEIGHT);
    if (scroll.offset > max) {
      listRef.current?.scrollToOffset({ offset: max, animated: true });
    }
  };

  const updateRef = useRef(update);
  updateRef.current = update;

  // Runs every frame while dragging: scrolls the list when the finger is
  // near the top or bottom edge, and moving towards it.
  const autoScroll = () => {
    if (!drag.active) return;
    const top = scroll.windowTop;
    const bottom = scroll.windowTop + scroll.viewHeight - insetRef.current;
    const y = drag.lastMoveY;
    let speed = 0;
    if (drag.lastDy < 0 && y < top + AUTOSCROLL_EDGE) {
      speed =
        -AUTOSCROLL_MAX_SPEED *
        Math.min(1, (top + AUTOSCROLL_EDGE - y) / AUTOSCROLL_EDGE);
    } else if (drag.lastDy > 0 && y > bottom - AUTOSCROLL_EDGE) {
      speed =
        AUTOSCROLL_MAX_SPEED *
        Math.min(1, (y - (bottom - AUTOSCROLL_EDGE)) / AUTOSCROLL_EDGE);
    }
    const next = Math.max(0, Math.min(maxScroll(), scroll.offset + speed));
    if (next !== scroll.offset) {
      scroll.offset = next;
      listRef.current?.scrollToOffset({ offset: next, animated: false });
      update();
      const travelled = Math.abs(next - drag.scrollAtStart);
      if (travelled > scroll.viewHeight * 5) setFarAway(true);
    }
    drag.frame = requestAnimationFrame(autoScroll);
  };

  // Remembers where the touched row really is on screen. The touch itself
  // tells: how far down the screen it is (pageY), minus how far down the
  // handle it is (locationY). The handle is exactly as tall as the row.
  const locate = (event: GestureResponderEvent) => {
    const { pageY, locationY } = event.nativeEvent;
    listViewRef.current?.measureInWindow((_x, y, _width, height) => {
      scroll.windowTop = y;
      scroll.viewHeight = height;
      drag.startTop = pageY - locationY - y;
    });
  };

  // Called when the handle has been held for HOLD_MS.
  const activate = (id: string) => {
    drag.holdTimer = null;
    setHoldingId(null);
    const index = songsRef.current.findIndex(song => song.id === id);
    if (index < 0) return; // it was removed during the hold
    // A short, light tap from the phone's vibration motor, so you can feel
    // the moment the song comes loose and can be moved.
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    // Where the row is tells how far the list is really scrolled. The phone's
    // own reports of that can be late or missing, so don't rely on them.
    scroll.offset = Math.max(0, index * ROW_HEIGHT - drag.startTop);
    drag.active = true;
    drag.id = id;
    drag.from = index;
    drag.hover = index;
    drag.scrollAtStart = scroll.offset;
    drag.targets.clear();
    dragY.setValue(drag.startTop);
    // A row that was half hidden at the edge glides fully into view.
    if (topForFinger() !== drag.startTop) {
      Animated.timing(dragY, {
        toValue: topForFinger(),
        duration: 120,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }).start();
    }
    setActiveId(id);
    Animated.spring(lift, {
      toValue: 1,
      damping: 14,
      stiffness: 220,
      useNativeDriver: false,
    }).start();
    drag.frame = requestAnimationFrame(autoScroll);
  };

  const cancelHold = () => {
    if (drag.holdTimer) clearTimeout(drag.holdTimer);
    drag.holdTimer = null;
    setHoldingId(null);
  };

  // Finger lifted (or the touch was taken away).
  const finish = () => {
    cancelHold();
    if (!drag.active) return;
    drag.active = false;
    cancelAnimationFrame(drag.frame);
    const { id, from, hover } = drag;
    // Glide the song into its new slot, then update the real order.
    Animated.parallel([
      Animated.timing(dragY, {
        toValue: hover * ROW_HEIGHT - scroll.offset,
        duration: 150,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      }),
      Animated.timing(lift, {
        toValue: 0,
        duration: 150,
        useNativeDriver: false,
      }),
    ]).start(() => {
      needsReset.current = true;
      // Only if the song is still where it was: the queue may have moved on.
      if (hover !== from && songsRef.current[from]?.id === id) {
        onMoveRef.current(from, hover);
      }
      setActiveId(null);
      setFarAway(false);
    });
  };

  // The queue changed in the middle of a drag. Keep holding the same song at the same spot.
  useLayoutEffect(() => {
    if (!drag.active) return;
    const index = songs.findIndex(song => song.id === drag.id);
    if (index < 0) {
      // The dragged song itself is gone: let go of it.
      drag.active = false;
      cancelAnimationFrame(drag.frame);
      lift.setValue(0);
      needsReset.current = true;
      setActiveId(null);
      setFarAway(false);
      return;
    }
    drag.from = index;
    drag.hover = -1; // forces the other rows to be placed again
    updateRef.current();
  }, [songs, drag, lift]);

  // After the new order has been drawn, put every offset back to 0. This
  // runs before the screen is painted, so the rows never visibly jump.
  useLayoutEffect(() => {
    if (!needsReset.current) return;
    needsReset.current = false;
    offsets.forEach(value => value.setValue(0));
    drag.targets.clear();
  }, [songs, activeId, offsets, drag]);

  // Stop timers if the screen goes away mid-drag.
  useEffect(
    () => () => {
      if (drag.holdTimer) clearTimeout(drag.holdTimer);
      cancelAnimationFrame(drag.frame);
    },
    [drag],
  );

  // One PanResponder per song. It's created once per song and reads
  // everything else from refs.
  const handlersFor = useHandlerCache(id =>
    PanResponder.create({
      // Claim the touch as soon as it lands on the handle.
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // Never hand the touch over to the list while we own it.
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event, gesture) => {
        // A second finger on another row doesn't take over a drag.
        if (drag.active || drag.holdTimer) return;
        // Rows are moving up to close a gap: wait until they're in place.
        if (removing.size > 0) return;
        drag.id = id;
        // Start fresh: nothing of the previous drag may count for this one.
        drag.lastDy = 0;
        drag.lastMoveY = gesture.y0;
        locate(event);
        setHoldingId(id);
        drag.holdTimer = setTimeout(() => activate(id), HOLD_MS);
      },
      onPanResponderMove: (_event, gesture) => {
        if (drag.id !== id) return;
        if (drag.active) {
          drag.lastDy = gesture.dy;
          drag.lastMoveY = gesture.moveY;
          update();
        } else if (Math.abs(gesture.dy) > HOLD_SLOP) {
          cancelHold(); // moved too early: not a hold
        }
      },
      onPanResponderRelease: () => drag.id === id && finish(),
      onPanResponderTerminate: () => drag.id === id && finish(),
    }),
  );

  const renderItem = ({ item }: { item: Song }) => (
    <Animated.View
      style={[
        { transform: [{ translateY: offsetFor(item.id) }] },
        // The song itself is on the layer above the list now.
        item.id === activeId && styles.hidden,
      ]}
    >
      <SwipeToRemove
        height={ROW_HEIGHT}
        // Not while a song is being held or dragged.
        canSwipe={() => !drag.active && !drag.holdTimer}
        onRemoveStart={() => startRemoving(item.id)}
        onRemoveEnd={() => {
          removing.delete(item.id);
          onRemove(item.id);
        }}
      >
        <QueueRow
          song={item}
          dragHandlers={handlersFor(item.id).panHandlers}
          holding={item.id === holdingId}
          isCurrent={item.id === currentId}
          onPress={onPlay}
        />
      </SwipeToRemove>
    </Animated.View>
  );

  const activeSong = songs.find(song => song.id === activeId);

  return (
    <View ref={listViewRef} style={styles.fill}>
      <FlatList
        ref={listRef}
        data={songs}
        keyExtractor={song => song.id}
        renderItem={renderItem}
        // Re-render rows when these change, not only when `songs` does.
        extraData={[activeId, holdingId, currentId]}
        // Every row is the same height, so FlatList can skip measuring.
        getItemLayout={(_, index) => ({
          length: ROW_HEIGHT,
          offset: ROW_HEIGHT * index,
          index,
        })}
        scrollEnabled={activeId === null}
        // Normally rows far outside the screen are removed. The dragged row
        // must stay, because its handle is what receives the touch. So on
        // a long trip, keep everything (this counts in screens).
        windowSize={farAway ? 1000 : 21}
        removeClippedSubviews={false}
        onScroll={e => {
          // During a drag this list is only scrolled from here, and these
          // reports arrive late, so they'd set the position back.
          if (!drag.active) scroll.offset = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        onLayout={e => {
          scroll.viewHeight = e.nativeEvent.layout.height;
          stayInsideList();
        }}
        onContentSizeChange={stayInsideList}
        contentContainerStyle={{ paddingBottom: bottomInset }}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={ListEmptyComponent}
      />

      {/* The dragged song, above the list. */}
      {activeSong && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.dragged,
            {
              transform: [
                { translateY: dragY },
                {
                  scale: lift.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.03],
                  }),
                },
              ],
            },
          ]}
        >
          <Animated.View style={[styles.highlight, { opacity: lift }]} />
          <QueueRow song={activeSong} isCurrent={activeSong.id === currentId} />
        </Animated.View>
      )}
    </View>
  );
}

// Keeps one PanResponder per song for the lifetime of the list, so the
// handlers don't get rebuilt (and lose the touch) on every re-render.
function useHandlerCache(
  create: (id: string) => ReturnType<typeof PanResponder.create>,
) {
  const cache = useRef(
    new Map<string, ReturnType<typeof PanResponder.create>>(),
  ).current;
  const createRef = useRef(create);
  createRef.current = create;
  return useMemo(
    () => (id: string) => {
      let handlers = cache.get(id);
      if (!handlers) {
        handlers = createRef.current(id);
        cache.set(id, handlers);
      }
      return handlers;
    },
    [cache],
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  hidden: {
    opacity: 0,
  },
  dragged: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  highlight: {
    ...StyleSheet.absoluteFill,
    borderRadius: 16,
    // Solid, so the rows it slides over don't show through.
    backgroundColor: '#2A1748',
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
});
