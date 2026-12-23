import { NavigationAction, useNavigation } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';

// For a page inside a BubbleReveal. Leaving the page (its close button, the
// phone's back gesture) is held back until the bubble has shrunk, then let
// through. Being replaced by another page isn't held back: that page slides
// in over it instead. Pass both results on to <BubbleReveal>.
// With `enabled` false the page isn't in a bubble, so it just closes.
export function useBubbleClose(enabled = true) {
  const navigation = useNavigation();
  const [closing, setClosing] = useState(false);
  const leaving = useRef<NavigationAction | null>(null);
  useEffect(
    () =>
      navigation.addListener('beforeRemove', e => {
        if (!enabled || leaving.current || e.data.action.type === 'REPLACE')
          return;
        e.preventDefault();
        leaving.current = e.data.action;
        setClosing(true);
      }),
    [navigation, enabled],
  );
  const onClosed = useCallback(() => {
    if (leaving.current) navigation.dispatch(leaving.current);
  }, [navigation]);
  return { closing, onClosed };
}
