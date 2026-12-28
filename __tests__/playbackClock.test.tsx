import { Animated } from 'react-native';
import renderer, { act, ReactTestRenderer } from 'react-test-renderer';
import { usePlaybackClock } from '../src/hooks/usePlaybackClock';

// The smooth clock behind the timeline and the lyrics: always close to the real
// player, without hops.

let mockSeconds = 0; // where the player really is
let mockPlaying = false;
let mockTell = () => {};
jest.mock('../src/player/audioEngine', () => ({
  playbackSeconds: () => mockSeconds,
}));
jest.mock('../src/store/playerStore', () => ({
  usePlayerStore: {
    getState: () => ({ isPlaying: mockPlaying }),
    subscribe: (listener: () => void) => {
      mockTell = listener;
      return () => {};
    },
  },
}));

// What the clock shows, worked out from the animation it started last.
let shown: () => number;
let page: ReactTestRenderer;
function Probe() {
  usePlaybackClock();
  return null;
}
const STEP = 50; // ms
// Lets time go by. `speed`: 1 = the player plays, 0 = it's stuck.
function pass(seconds: number, speed: number) {
  const values: number[] = [];
  for (let ms = 0; ms < seconds * 1000; ms += STEP) {
    mockSeconds += (STEP / 1000) * speed;
    jest.advanceTimersByTime(STEP);
    values.push(shown());
  }
  return values;
}
const change = (playing: boolean, seconds = mockSeconds) => {
  mockPlaying = playing;
  mockSeconds = seconds;
  mockTell();
};
const steps = (values: number[]) =>
  values.slice(1).map((value, i) => value - values[i]);

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(Animated.Value.prototype, 'setValue').mockImplementation(value => {
    shown = () => value;
  });
  jest
    .spyOn(Animated.Value.prototype, 'stopAnimation')
    .mockImplementation(() => {});
  jest.spyOn(Animated, 'timing').mockImplementation((_value, config) => {
    const { toValue, duration, easing } = config;
    const from = shown();
    const since = Date.now();
    shown = () => {
      const part = Math.min(1, (Date.now() - since) / duration!);
      return from + (Number(toValue) - from) * easing!(part);
    };
    return { start: () => {} } as Animated.CompositeAnimation;
  });
  mockSeconds = 20;
  mockPlaying = false;
  act(() => {
    page = renderer.create(<Probe />);
  });
}, 30_000);
afterEach(() => {
  act(() => page.unmount());
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('runs evenly at the speed of the music', () => {
  change(true);
  const values = pass(35, 1); // longer than one run of the clock
  steps(values).forEach(step => expect(step).toBeCloseTo(STEP / 1000, 2));
  expect(shown()).toBeCloseTo(mockSeconds, 1);
});

test('a player that starts late: never backwards, and right in the end', () => {
  change(true);
  const values = [...pass(0.7, 0), ...pass(5, 1)];
  steps(values).forEach(step => {
    expect(step).toBeGreaterThanOrEqual(0);
    expect(step).toBeLessThan(0.1); // at most twice as fast
  });
  expect(Math.abs(shown() - mockSeconds)).toBeLessThan(0.1);
});

test('a stuck player: it does not run away', () => {
  change(true);
  pass(20, 0);
  expect(shown()).toBeLessThan(mockSeconds + 1.1);
});

test('a jump and a pause are followed at once', () => {
  change(true);
  pass(3, 1);
  change(true, 90);
  expect(shown()).toBeCloseTo(90);
  pass(1, 1);
  change(false);
  expect(shown()).toBeCloseTo(91);
  pass(3, 0);
  expect(shown()).toBeCloseTo(91);
});
