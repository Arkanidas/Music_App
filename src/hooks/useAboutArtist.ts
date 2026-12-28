import { useEffect, useState } from 'react';
import {
  ArtistFacts,
  ArtistInfo,
  fetchArtistFacts,
  fetchArtistInfo,
} from '../api/artists';

export type AboutArtist = {
  facts?: ArtistFacts; // from the Pi: quick
  info?: ArtistInfo; // photo and bio, from the internet: can take seconds
  loading: boolean; // the bio may still come
};

// What there is to tell about an artist. Without an id it does nothing. The
// parts appear one by one, as soon as they're there.
export function useAboutArtist(artistId?: string): AboutArtist {
  const [about, setAbout] = useState<AboutArtist & { id?: string }>({
    loading: true,
  });
  useEffect(() => {
    if (!artistId) return;
    let cancelled = false; // another artist came before the answer
    const add = (more: Partial<AboutArtist>) => {
      if (!cancelled) setAbout(old => ({ ...old, ...more }));
    };
    setAbout({ id: artistId, loading: true });
    fetchArtistFacts(artistId)
      .then(facts => add({ facts }))
      .catch(() => {});
    fetchArtistInfo(artistId)
      .then(info => add({ info, loading: false }))
      .catch(() => add({ loading: false }));
    return () => {
      cancelled = true;
    };
  }, [artistId]);
  if (!artistId) return { loading: false };
  // Never the previous artist's text under the new name.
  return about.id === artistId ? about : { loading: true };
}
