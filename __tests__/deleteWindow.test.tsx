import { Text } from 'react-native';
import renderer, { act, ReactTestRenderer } from 'react-test-renderer';
import { PlaylistMenu } from '../src/components/PlaylistMenu';
import { Playlist } from '../src/types/music';

// The window that asks before a playlist is deleted: the right words, and
// nothing is deleted without a tap on "Delete".

const mockRemove = jest.fn(() => Promise.resolve());
jest.mock('../src/store/playlistStore', () => ({
  usePlaylistStore: { getState: () => ({ remove: mockRemove }) },
}));
jest.mock('../src/store/toastStore', () => ({
  useToastStore: { getState: () => ({ showToast: jest.fn() }) },
}));
jest.mock('../src/api/library', () => ({ LIKED_ID: 'liked' }));
jest.mock('../src/theme/BlurTarget', () => ({
  useScreenBlurTarget: jest.fn(),
}));
jest.mock('@react-navigation/native', () => ({ useNavigation: jest.fn() }));
jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: 'Icon' }));
jest.mock('expo-blur', () => ({ BlurView: 'BlurView' }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'Gradient' }));

const playlist = { id: 'p1', name: 'Classics', isPublic: false } as Playlist;
const button = { x: 300, y: 80, width: 40, height: 40 };
const onClose = jest.fn();
let page: ReactTestRenderer;

const texts = () =>
  page.root.findAllByType(Text).map(({ props }) => [props.children].join(''));
// Taps whatever has this text in it.
const tap = (label: string) =>
  act(() => {
    let node = page.root
      .findAllByType(Text)
      .find(({ props }) => props.children === label)!.parent!;
    while (!node.props.onPress) node = node.parent!;
    node.props.onPress();
  });

beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  await act(async () => {
    page = renderer.create(
      <PlaylistMenu
        playlist={playlist}
        anchor={button}
        onClose={onClose}
        onDeleted={jest.fn()}
      />,
    );
  });
  await tap('Delete playlist');
}, 30_000); // the first time, loading React Native takes a while
afterEach(async () => {
  await act(async () => page.unmount());
  jest.useRealTimers();
});

test('asks with the name of the playlist, in place of the menu', () => {
  expect(texts()).toEqual([
    'Delete Classics?',
    '“Classics” will be removed.\nThis cannot be undone.',
    'Cancel',
    'Delete',
  ]);
  expect(mockRemove).not.toHaveBeenCalled();
});

test('Cancel closes it and deletes nothing', async () => {
  await tap('Cancel');
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(mockRemove).not.toHaveBeenCalled();
});

test('Delete deletes that playlist', async () => {
  await tap('Delete');
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(mockRemove).toHaveBeenCalledWith('p1');
});
