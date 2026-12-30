import { ComponentType } from 'react';
import { Song } from '../types/music';
import { ElectronicBackground } from './ElectronicBackground';
import { HardBackground } from './HardBackground';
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
  restColor?: string; // the rest of it; see-through white without one
  // songId: null once another genre's song plays, while this one fades out.
  Background: ComponentType<{ isPlaying: boolean; songId: string | null }>;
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
    not: ['edm', 'drill and bass'],
    color: '#A3E635',
    Background: HipHopBackground,
  },
  // The fast and hard ones: hardstyle, hard techno, hardcore, frenchcore…
  {
    name: 'hard',
    words: [
      'hardstyle',
      'rawstyle',
      'jumpstyle',
      'hard techno',
      'hardtek',
      'hard dance',
      'hardcore',
      'deathcore',
      'frenchcore',
      'speedcore',
      'terrorcore',
      'breakcore',
      'uptempo',
      'gabber',
    ],
    color: '#FF2D60',
    restColor: '#7A5468',
    Background: HardBackground,
  },
  // Electronic, EDM, techno, every kind of house and trance, dubstep…
  {
    name: 'electronic',
    words: [
      'electro', // also electronic, electronica
      'edm',
      'idm',
      'techno',
      'house',
      'trance',
      'dance',
      'dubstep',
      'vaporwave',
      'synthwave',
      'chillwave',
      'drum and bass',
      'drum n bass',
      'drum & bass',
      'dnb',
      'drill and bass',
      'future bass',
      'bass music',
      'breakbeat',
      'big beat',
      'jungle',
      'garage',
      'rave',
      'moombahton',
      'trip hop',
      'downtempo',
      'ambient',
      'nu disco',
    ],
    not: ['dancehall'],
    color: '#22D3EE',
    restColor: '#7488A8', // not see-through: the lasers stay behind it
    Background: ElectronicBackground,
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
  // "Locked Out Of Heaven (Hardstyle)"
  BAKI: 'hardstyle',
  'The Chainsmokers': 'electronic',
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
  const looks = names.map(lookOf).filter(look => look !== null);
  // Hard songs are often called electronic as well. That says less.
  const hard = looks.find(look => look.name === 'hard');
  return looks[0]?.name === 'electronic' && hard ? hard : looks[0] ?? null;
}

function lookOf(genreName: string): Genre | null {
  // "Hip-Hop" and "hip hop" are the same.
  const plain = genreName.toLowerCase().replace(/-/g, ' ');
  const has = (word: string) => plain.includes(word);
  return (
    GENRES.find(({ words, not }) => words.some(has) && !not?.some(has)) ?? null
  );
}
