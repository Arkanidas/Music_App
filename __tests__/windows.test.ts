import { keepNewest, runOnce } from '../src/utils/windows';

// Two windows of the app at once (see utils/windows.ts).

function setUp() {
  let shared: string | null = null;
  const connect = keepNewest<string>(value => {
    shared = value;
  });
  return { connect, now: () => shared };
}

test('one window: there, and gone again', () => {
  const { connect, now } = setUp();
  const first = connect();
  first('A');
  expect(now()).toBe('A');
  first(null);
  expect(now()).toBeNull();
});

test('the old window closing does not take away the new one', () => {
  const { connect, now } = setUp();
  const first = connect();
  const second = connect();
  first('A');
  second('B');
  expect(now()).toBe('B');
  first(null);
  expect(now()).toBe('B');
});

test('also when the old window draws once more before it closes', () => {
  const { connect, now } = setUp();
  const first = connect();
  const second = connect();
  first('A');
  second('B');
  first(null); // React takes the link away and gives it back
  first('A');
  first(null);
  expect(now()).toBe('B');
});

test('something shared runs once, until the last window closes', () => {
  const stop = jest.fn();
  const start = jest.fn(() => stop);
  const run = runOnce(start);
  const closeFirst = run();
  const closeSecond = run();
  closeFirst();
  expect(start).toHaveBeenCalledTimes(1);
  expect(stop).not.toHaveBeenCalled();
  closeSecond();
  expect(stop).toHaveBeenCalledTimes(1);
  run(); // opened again later
  expect(start).toHaveBeenCalledTimes(2);
});
