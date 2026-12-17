import { findIcon } from '../data/coverOptions';
import { useCoverStore } from '../store/coverStore';
import { Playlist } from '../types/music';
import { CoverPreview } from './CoverPreview';

type Props = {
  playlist: Pick<Playlist, 'id' | 'coverArt'>;
  size: number;
  radius?: number;
};

// A playlist's cover, wherever it's shown: the custom one from the
// "Edit cover" page if the user saved one, otherwise the normal cover.
// Because it reads the cover store, every place using it updates as soon
// as a new cover is saved.
export function PlaylistCover({ playlist, size, radius }: Props) {
  const custom = useCoverStore(state => state.covers[playlist.id]);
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
