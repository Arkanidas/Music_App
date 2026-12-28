import { Text, View } from 'react-native';
import renderer, { act, ReactTestRenderer } from 'react-test-renderer';
import { WaveformSlider } from '../src/components/WaveformSlider';

// Dragging the song's timeline: it follows the finger, is cancelled outside,
// and never jumps.

jest.mock('../src/hooks/useWave', () => ({ useWave: () => null }));
jest.mock('../src/hooks/usePlaybackClock', () => {
  const { Animated } = require('react-native');
  const clock = new Animated.Value(50);
  return { usePlaybackClock: () => clock };
});

// The timeline on the screen, and a song of 100 seconds that's at 0:50.
const LEFT = 20;
const TOP = 500;
const WIDTH = 300;
const onSeek = jest.fn();
let slider: ReactTestRenderer;
const element = (songId: string, position = 50) => (
  <WaveformSlider
    songId={songId}
    duration={100}
    position={position}
    onSeek={onSeek}
  />
);

type Touch = { x: number; y: number; finger?: number };
const bars = () =>
  slider.root
    .findAllByType(View)
    .find(({ props }) => props.accessibilityRole === 'adjustable')!.props;
const shown = () => slider.root.findAllByType(Text)[0].props.children;

// What the phone sends. locationX/Y is measured from whatever is under the
// finger: only the timeline itself when the finger is on it.
function event(touches: Touch[], changed: Touch = touches[0]) {
  const all = touches.map(({ x, y, finger = 0 }) => {
    const isOn = y >= TOP && y <= TOP + 56 && x >= LEFT && x <= LEFT + WIDTH;
    return {
      identifier: finger,
      pageX: x,
      pageY: y,
      locationX: isOn ? x - LEFT : x % 37, // something else's own place
      locationY: isOn ? y - TOP : y % 37,
      timestamp: 0,
    };
  });
  const main = all[touches.indexOf(changed)] ?? all[0];
  return {
    nativeEvent: { ...main, touches: all, changedTouches: [main] },
    touchHistory: {
      touchBank: [],
      numberActiveTouches: 0, // only for sums this slider does not use
      indexOfSingleActiveTouch: -1,
      mostRecentTimeStamp: 0,
    },
  };
}
const down = (x: number, y = TOP + 20) =>
  act(() => bars().onResponderGrant(event([{ x, y }])));
const move = (...touches: Touch[]) =>
  act(() => {
    const e = event(touches);
    e.touchHistory.mostRecentTimeStamp = ++time; // else it's seen as a repeat
    bars().onResponderMove(e);
  });
const up = (x: number, y: number) =>
  act(() => bars().onResponderRelease(event([{ x, y }])));
let time = 0;

beforeEach(() => {
  onSeek.mockClear();
  act(() => {
    slider = renderer.create(element('song'));
  });
  act(() => bars().onLayout({ nativeEvent: { layout: { width: WIDTH } } }));
}, 30_000);
afterEach(() => act(() => slider.unmount()));

test('a tap jumps to that place', () => {
  down(LEFT + 60);
  up(LEFT + 60, TOP + 20);
  expect(onSeek.mock.calls).toEqual([[20]]);
});

test('dragging sideways follows the finger', () => {
  down(LEFT + 150);
  for (const [x, time_] of [
    [30, '0:10'],
    [240, '1:20'],
    [90, '0:30'],
  ] as const) {
    move({ x: LEFT + x, y: TOP + 20 });
    expect(shown()).toBe(time_);
  }
  expect(onSeek).not.toHaveBeenCalled(); // only when you let go
  up(LEFT + 90, TOP + 20);
  expect(onSeek.mock.calls).toEqual([[30]]);
});

test('a little above or below still counts, without a jump', () => {
  down(LEFT + 90);
  for (let y = TOP - 23; y <= TOP + 56 + 23; y++) {
    move({ x: LEFT + 90, y });
    expect(shown()).toBe('0:30');
  }
  up(LEFT + 90, TOP + 70);
  expect(onSeek.mock.calls).toEqual([[30]]);
});

test.each([
  ['up', LEFT + 90, TOP - 300],
  ['down', LEFT + 90, TOP + 300],
  ['far left', LEFT - 60, TOP + 20],
  ['far right', LEFT + WIDTH + 60, TOP + 20],
])('leaving it (%s) cancels, also after coming back', (_name, x, y) => {
  down(LEFT + 90);
  expect(shown()).toBe('0:30');
  for (const place of [
    { x, y },
    { x: x + 5, y: y + 5 },
    { x: LEFT + 200, y: TOP + 20 }, // back inside
    { x, y },
  ]) {
    move(place);
    expect(shown()).toBe('0:50'); // where the song is
  }
  move({ x: LEFT + 200, y: TOP + 20 });
  up(LEFT + 200, TOP + 20);
  expect(onSeek).not.toHaveBeenCalled();
  // A new touch works again.
  down(LEFT + 60);
  up(LEFT + 60, TOP + 20);
  expect(onSeek.mock.calls).toEqual([[20]]);
});

test('the very start and end can be reached', () => {
  down(LEFT + 90);
  move({ x: 0, y: TOP + 20 });
  expect(shown()).toBe('0:00');
  move({ x: LEFT + WIDTH + 20, y: TOP + 20 });
  expect(shown()).toBe('1:40');
});

test('a second finger changes nothing', () => {
  down(LEFT + 90);
  const second = { x: 300, y: 50, finger: 1 };
  move(second, { x: LEFT + 90, y: TOP + 20 });
  expect(shown()).toBe('0:30');
  move(second); // the first finger is gone
  expect(shown()).toBe('0:30');
});

test('the song playing on does not move the slider during a drag', () => {
  down(LEFT + 90);
  act(() => slider.update(element('song', 51)));
  expect(shown()).toBe('0:30');
});

test('another song starting cancels the drag', () => {
  down(LEFT + 90);
  act(() => slider.update(element('next', 0)));
  expect(shown()).toBe('0:00');
  up(LEFT + 90, TOP + 20);
  expect(onSeek).not.toHaveBeenCalled();
});

test('a wild drag shows the finger or the song, nothing else', () => {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let drag = 0; drag < 200; drag++) {
    down(LEFT + random() * WIDTH, TOP + random() * 56);
    let cancelled = false;
    for (let step = 0; step < 15; step++) {
      const x = random() * 360;
      const y = TOP - 60 + random() * 180;
      cancelled ||=
        y < TOP - 24 || y > TOP + 80 || x < LEFT - 24 || x > LEFT + WIDTH + 24;
      move({ x, y });
      const finger = Math.min(1, Math.max(0, (x - LEFT) / WIDTH)) * 100;
      const seconds = cancelled ? 50 : Math.floor(finger + 0.001);
      const [m, s] = shown().split(':').map(Number);
      expect(m * 60 + s).toBe(seconds);
    }
    up(LEFT, TOP);
    expect(onSeek).toHaveBeenCalledTimes(cancelled ? 0 : 1);
    onSeek.mockClear();
  }
});
