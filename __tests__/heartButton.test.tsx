import { Animated } from 'react-native';
import { act, create, ReactTestRenderer } from 'react-test-renderer';
import { HeartButton } from '../src/components/HeartButton';

// The heart on the player page: it only animates when you like a song.

jest.mock('@expo/vector-icons', () => ({
  MaterialCommunityIcons: () => null,
}));

function tap(isFavourite: boolean) {
  const timing = jest.spyOn(Animated, 'timing');
  timing.mockClear();
  const onPress = jest.fn();
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(<HeartButton isFavourite={isFavourite} onPress={onPress} />);
  });
  const button = tree.root.find(
    node => node.props.accessibilityRole === 'button' && node.props.onPress,
  );
  act(() => button.props.onPress());
  const animations = timing.mock.calls.length;
  act(() => tree.unmount());
  return { presses: onPress.mock.calls.length, animations };
}

test('liking a song plays the animation', () => {
  expect(tap(false)).toEqual({ presses: 1, animations: 1 });
});

test('taking the like away does not', () => {
  expect(tap(true)).toEqual({ presses: 1, animations: 0 });
});
