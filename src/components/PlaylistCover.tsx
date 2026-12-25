import { LIKED_ID } from '../api/library';
import { findIcon } from '../data/coverOptions';
import { CustomCover, useCoverStore } from '../store/coverStore';
import { Playlist } from '../types/music';
import { CoverPreview } from './CoverPreview';

type Props = {
  playlist: Pick<Playlist, 'id' | 'coverArt'>;
  size: number;
  radius?: number;
};

// Liked Songs has no cover on the server: a heart, until the user makes one.
const LIKED_COVER: CustomCover = { background: '#7C3AED', iconId: '2764' };

// The colour and icon of a playlist's cover. undefined: it has the normal one.
export function useCustomCover(playlistId: string): CustomCover | undefined {
  const saved = useCoverStore(state => state.covers[playlistId]);
  const hasOwn = saved?.background || saved?.iconId;
  return playlistId === LIKED_ID && !hasOwn ? LIKED_COVER : saved;
}

// A playlist's cover, wherever it's shown: the custom one from the
// "Edit cover" page if the user saved one, otherwise the normal cover.
// Because it reads the cover store, every place using it updates as soon
// as a new cover is saved.
export function PlaylistCover({ playlist, size, radius }: Props) {
  const custom = useCustomCover(playlist.id);
  return (
    <CoverPreview
      size={size}
      radius={radius}
      background={custom?.background ?? null}
      icon={findIcon(custom?.iconId ?? null)}
      fallback={playlist.coverArt}
    />
  );
}
