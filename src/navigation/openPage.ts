import {
  createNavigationContainerRef,
  NavigationContainerRef,
} from '@react-navigation/native';
import { create } from 'zustand';
import { keepNewest } from '../utils/windows';
import type { RootStackParamList } from './RootStack';

// Tells things that live outside the pages, like the Now Playing pill, which
// page is open. App.tsx connects navigationRef to the navigator and calls
// updateOpenPage every time the page changes.
export const navigationRef = createNavigationContainerRef<RootStackParamList>();

// Every App gets its own connection, so an old window that closes late can't
// disconnect the new one.
export const connectNavigation = keepNewest<
  NavigationContainerRef<RootStackParamList>
>(navigator => {
  navigationRef.current = navigator;
});

// Pages inside a tab that cover the whole screen: the tab bar hides on them.
export const PAGES_WITHOUT_TAB_BAR = ['EditCover', 'Search'];

type OpenPage = {
  name: string; // the open page; with the player open, the page behind it
  hasTabBar: boolean; // is the tab bar showing on that page?
  playerOpen: boolean; // is the full player on top of it?
};

export const useOpenPage = create<OpenPage>(() => ({
  name: '',
  hasTabBar: false,
  playerOpen: false,
}));

// The part of React Navigation's state used here. A page that holds other
// pages (the tabs, a stack) has a `state` of its own, and so on.
type PageState = { index?: number; routes: PageRoute[] };
type PageRoute = { name: string; state?: PageState };

export function updateOpenPage() {
  const pages: PageRoute[] = navigationRef.getRootState()?.routes ?? [];
  const playerOpen = pages.at(-1)?.name === 'Player';
  const top = pages.filter(page => page.name !== 'Player').at(-1);
  if (!top) return;

  // Go down through the navigators to the page that's really showing.
  let page = top;
  while (page.state) page = page.state.routes[page.state.index ?? 0];

  useOpenPage.setState({
    name: page.name,
    hasTabBar:
      top.name === 'Tabs' && !PAGES_WITHOUT_TAB_BAR.includes(page.name),
    playerOpen,
  });
}
