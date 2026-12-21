import {
  ComponentProps,
  ComponentRef,
  createContext,
  ReactElement,
  useContext,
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
  PanResponder,
  StyleSheet,
  View,
} from 'react-native';
import { colors } from '../theme/colors';
import { Song } from '../types/music';
import { QueueRow, ROW_HEIGHT } from './QueueRow';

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
  onMove: (from: number, to: number) => void;
  bottomInset: number; // space hidden behind the tab bar
  ListEmptyComponent?: ReactElement;
};

// Which row is being dragged, so each FlatList cell can put that row on top.
const ActiveIndexContext = createContext<number | null>(null);

// The queue list with hold-to-drag reordering, like Spotify:
// hold the six dots for half a second → the row lifts and highlights →
// drag it up or down → the other rows slide out of the way → let go.
export function QueueList({
  songs,
  onMove,
  bottomInset,
  ListEmptyComponent,
}: Props) {
  const listRef = useRef<FlatList<Song>>(null);

  // ── State that changes what is drawn ──
  const [holdingIndex, setHoldingIndex] = useState<number | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  // ── Animated values ──
  // How far the dragged row has moved from its own place, in pixels.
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
    from: -1, // where the dragged song started
    hover: -1, // where it would land if released now
    active: false,
    holdTimer: null as ReturnType<typeof setTimeout> | null,
    lastDy: 0, // finger movement since the touch started
    lastMoveY: 0, // finger position on screen
    scrollAtStart: 0,
    targets: new Map<string, number>(), // each row's current slide target
    frame: 0, // the auto-scroll animation frame
  }).current;
  const scroll = useRef({
    offset: 0,
    contentHeight: 0,
    viewHeight: 0,
    windowTop: 0,
  }).current;
  const songsRef = useRef(songs);
  songsRef.current = songs;
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const listViewRef = useRef<ComponentRef<typeof View>>(null);
  const needsReset = useRef(false);

  // ── The drag logic ──

  // Recalculates where the dragged row is and slides the others aside.
  const update = () => {
    const count = songsRef.current.length;
    // Finger movement plus however far the list scrolled during the drag.
    const moved = drag.lastDy + (scroll.offset - drag.scrollAtStart);

    // Keep the row inside the visible part of the list, so it can't be
    // pulled above the list's top edge or down behind the tab bar. Measured
    // as the row's top edge inside the list's content:
    //   highest: the top of what's visible (and never above the first row)
    //   lowest:  one row above the bottom of what's visible (never below
    //            the last row)
    // If the finger goes further, the row waits at the edge while the list
    // auto-scrolls underneath it.
    const startTop = drag.from * ROW_HEIGHT;
    const highest = Math.max(0, scroll.offset);
    const lowest = Math.max(
      highest,
      Math.min(
        (count - 1) * ROW_HEIGHT,
        scroll.offset + scroll.viewHeight - bottomInset - ROW_HEIGHT,
      ),
    );
    const rowTop = Math.max(highest, Math.min(lowest, startTop + moved));
    const total = rowTop - startTop;
    dragY.setValue(total);

    const hover = Math.max(
      0,
      Math.min(count - 1, drag.from + Math.round(total / ROW_HEIGHT)),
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

  // Runs every frame while dragging: scrolls the list when the finger is
  // near the top or bottom edge.
  const autoScroll = () => {
    if (!drag.active) return;
    const top = scroll.windowTop;
    const bottom = scroll.windowTop + scroll.viewHeight - bottomInset;
    const y = drag.lastMoveY;
    let speed = 0;
    if (y < top + AUTOSCROLL_EDGE) {
      speed =
        -AUTOSCROLL_MAX_SPEED *
        Math.min(1, (top + AUTOSCROLL_EDGE - y) / AUTOSCROLL_EDGE);
    } else if (y > bottom - AUTOSCROLL_EDGE) {
      speed =
        AUTOSCROLL_MAX_SPEED *
        Math.min(1, (y - (bottom - AUTOSCROLL_EDGE)) / AUTOSCROLL_EDGE);
    }
    const maxOffset = Math.max(0, scroll.contentHeight - scroll.viewHeight);
    const next = Math.max(0, Math.min(maxOffset, scroll.offset + speed));
    if (next !== scroll.offset) {
      scroll.offset = next;
      listRef.current?.scrollToOffset({ offset: next, animated: false });
      update();
    }
    drag.frame = requestAnimationFrame(autoScroll);
  };

  // Called when the handle has been held for HOLD_MS.
  const activate = (index: number) => {
    drag.active = true;
    drag.from = index;
    drag.hover = index;
    drag.scrollAtStart = scroll.offset;
    drag.targets.clear();
    setHoldingIndex(null);
    setActiveIndex(index);
    Animated.spring(lift, {
      toValue: 1,
      damping: 14,
      stiffness: 220,
      useNativeDriver: false,
    }).start();
    // Where the list is on screen, for the auto-scroll edges.
    listViewRef.current?.measureInWindow((_x, y) => {
      scroll.windowTop = y;
    });
    drag.frame = requestAnimationFrame(autoScroll);
  };

  const cancelHold = () => {
    if (drag.holdTimer) clearTimeout(drag.holdTimer);
    drag.holdTimer = null;
    setHoldingIndex(null);
  };

  // Finger lifted (or the touch was taken away).
  const finish = () => {
    cancelHold();
    if (!drag.active) return;
    drag.active = false;
    cancelAnimationFrame(drag.frame);
    const { from, hover } = drag;
    // Glide the row into its new slot, then update the real order.
    Animated.parallel([
      Animated.timing(dragY, {
        toValue: (hover - from) * ROW_HEIGHT,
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
      if (hover !== from) {
        onMoveRef.current(from, hover);
      }
      setActiveIndex(null);
    });
  };

  // After the new order has been drawn, put every offset back to 0. This
  // runs before the screen is painted, so the rows never visibly jump.
  useLayoutEffect(() => {
    if (!needsReset.current) return;
    needsReset.current = false;
    dragY.setValue(0);
    offsets.forEach(value => value.setValue(0));
    drag.targets.clear();
  }, [songs, activeIndex, dragY, offsets, drag]);

  // Stop timers if the screen goes away mid-drag.
  useEffect(
    () => () => {
      if (drag.holdTimer) clearTimeout(drag.holdTimer);
      cancelAnimationFrame(drag.frame);
    },
    [drag],
  );

  // One PanResponder per row index. It's created once per index and reads
  // everything else from refs.
  const handlersFor = useHandlerCache(index =>
    PanResponder.create({
      // Claim the touch as soon as it lands on the handle.
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      // Never hand the touch over to the list while we own it.
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        setHoldingIndex(index);
        drag.holdTimer = setTimeout(() => activate(index), HOLD_MS);
      },
      onPanResponderMove: (_event, gesture) => {
        if (drag.active) {
          drag.lastDy = gesture.dy;
          drag.lastMoveY = gesture.moveY;
          update();
        } else if (Math.abs(gesture.dy) > HOLD_SLOP) {
          cancelHold(); // moved too early: not a hold
        }
      },
      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
    }),
  );

  const renderItem = ({ item, index }: { item: Song; index: number }) => {
    const isActive = index === activeIndex;
    const translateY = isActive ? dragY : offsetFor(item.id);
    const scale = isActive
      ? lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] })
      : 1;
    return (
      <Animated.View style={{ transform: [{ translateY }, { scale }] }}>
        {/* The highlight behind the lifted row. */}
        {isActive && (
          <Animated.View
            pointerEvents="none"
            style={[styles.highlight, { opacity: lift }]}
          />
        )}
        <QueueRow
          song={item}
          dragHandlers={handlersFor(index).panHandlers}
          holding={index === holdingIndex}
        />
      </Animated.View>
    );
  };

  return (
    <ActiveIndexContext.Provider value={activeIndex}>
      <View ref={listViewRef} style={styles.fill}>
        <FlatList
          ref={listRef}
          data={songs}
          keyExtractor={song => song.id}
          renderItem={renderItem}
          // Re-render rows when these change, not only when `songs` does.
          extraData={[activeIndex, holdingIndex]}
          CellRendererComponent={Cell}
          // Every row is the same height, so FlatList can skip measuring.
          getItemLayout={(_, index) => ({
            length: ROW_HEIGHT,
            offset: ROW_HEIGHT * index,
            index,
          })}
          scrollEnabled={activeIndex === null}
          onScroll={e => {
            scroll.offset = e.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={16}
          onLayout={e => {
            scroll.viewHeight = e.nativeEvent.layout.height;
          }}
          onContentSizeChange={(_w, h) => {
            scroll.contentHeight = h;
          }}
          contentContainerStyle={{ paddingBottom: bottomInset }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={ListEmptyComponent}
        />
      </View>
    </ActiveIndexContext.Provider>
  );
}

// FlatList wraps each row in a "cell". Rows that come later are drawn on top
// of earlier ones, so the dragged row's cell is raised above the others.
type CellProps = ComponentProps<typeof View> & { index: number };
function Cell({ index, style, ...rest }: CellProps) {
  const activeIndex = useContext(ActiveIndexContext);
  return (
    <View style={[style, index === activeIndex && styles.raised]} {...rest} />
  );
}

// Keeps one PanResponder per index for the lifetime of the list, so the
// handlers don't get rebuilt (and lose the touch) on every re-render.
function useHandlerCache(
  create: (index: number) => ReturnType<typeof PanResponder.create>,
) {
  const cache = useRef(
    new Map<number, ReturnType<typeof PanResponder.create>>(),
  ).current;
  const createRef = useRef(create);
  createRef.current = create;
  return useMemo(
    () => (index: number) => {
      let handlers = cache.get(index);
      if (!handlers) {
        handlers = createRef.current(index);
        cache.set(index, handlers);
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
  raised: {
    zIndex: 10,
    elevation: 10,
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
