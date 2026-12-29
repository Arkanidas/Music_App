import { ComponentType } from 'react';
import { Song } from '../types/music';
import { HipHopBackground } from './HipHopBackground';
import { PopBackground } from './PopBackground';
import { RockBackground } from './RockBackground';

// The genres that have their own look in the player. To add one: make its
// animation in this folder, like PopBackground.tsx, and add it to the list.

export type Genre = {
  name: string;
  words: string[]; // a genre with one of these in its name belongs to it
  not?: string[]; // unless one of these is in it too
  color: string; // the played part of the timeline
  Background: ComponentType<{ isPlaying: boolean }>;
};

// The first one that fits wins, so "pop rock" is pop.
const GENRES: Genre[] = [
  // Pop, electropop, pop rock, dance-pop, K-pop… but pop rap is rap.
  {
    name: 'pop',
    words: ['pop'],
    not: ['rap', 'hip hop'],
    color: '#F772B5',
    Background: PopBackground,
  },
  // Rock, hard rock, alternative rock, metal, nu metal, rap rock…
  {
    name: 'rock',
    words: ['rock', 'metal', 'rapcore'],
    color: '#F87171',
    Background: RockBackground,
  },
  // Hip hop, rap, gangsta rap, trap, drill, grime…
  {
    name: 'hip hop',
    words: [
      'hip hop',
      'hiphop',
      'rap', // also trap
      'drill',
      'grime',
      'crunk',
      'boom bap',
      'g funk',
      'horrorcore',
    ],
    color: '#A3E635',
    Background: HipHopBackground,
  },
];

// TRYING OUT: until the script on the Pi has given every song a genre, songs
// without one get it from their artist here. Remove this when it's done.
const TRY_OUT: Record<string, string> = {
  ABBA: 'pop',
  'Ariana Grande': 'pop',
  'Britney Spears': 'pop',
  Eminem: 'hip hop',
  'Katy Perry': 'pop',
  'Lady Gaga': 'pop',
  Madonna: 'pop',
  'Michael Jackson': 'pop',
  "Guns N' Roses": 'rock',
  Queen: 'rock',
  'Red Hot Chili Peppers': 'rock',
  Slayer: 'metal',
  'System Of A Down': 'metal',
  'Van Halen': 'rock',
};

// The look for a song, or null when none of its genres has one yet. A song can
// have several genres: the first one with a look decides.
export function genreOf(
  song: Pick<Song, 'genre' | 'genres'> & { artist?: string },
): Genre | null {
  const names = [song.genre, ...(song.genres ?? [])].filter(
    (name): name is string => !!name,
  );
  if (names.length === 0) {
    // "Rihanna/Drake": the first one counts.
    const tryOut = TRY_OUT[song.artist?.split('/')[0] ?? ''];
    if (tryOut) names.push(tryOut);
  }
  for (const name of names) {
    // "Hip-Hop" and "hip hop" are the same.
    const plain = name.toLowerCase().replace(/-/g, ' ');
    const has = (word: string) => plain.includes(word);
    const genre = GENRES.find(
      ({ words, not }) => words.some(has) && !not?.some(has),
    );
    if (genre) return genre;
  }
  return null;
}
