import { useEffect, useState } from 'react';
import { searchLibrary, SearchItem } from '../api/search';

const DELAY_MS = 250;

// Searches as you type. It waits until you've stopped typing for 250 ms
// before searching ("debouncing"), so typing "luna" sends one search to
// the Pi instead of four. Answers that arrive after the text has changed
// again are ignored, so old results never replace newer ones.
export function useSearch(query: string) {
  const [results, setResults] = useState<SearchItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(() => {
      searchLibrary(query)
        .then(found => !cancelled && setResults(found))
        .catch(() => !cancelled && setResults([]))
        .finally(() => !cancelled && setLoading(false));
    }, DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  return { results, loading };
}
