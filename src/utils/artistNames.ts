// Real names that look like several artists. They'd be recognised by their
// photo too, but the Pi may not have found one yet.
const ONE_ARTIST = ['ac/dc', 'tyler, the creator'];

// Between the artists in "Rina Sawayama/Elton John" or "50 Cent, DJ Whoo Kid".
// Not "&" or "and": those are mostly part of a name (Katrina & The Waves).
const SEPARATOR = /[/;,•|]|\b(feat|ft)\b/i;

// For a song by several artists, the Pi makes an extra "artist" with all their
// names. This recognises those: several names, and no photo. It has to be
// both: "Earth, Wind & Fire" has a photo, and some real artists have none.
export const isSeveralArtists = (name: string, hasPhoto: boolean): boolean =>
  !hasPhoto && SEPARATOR.test(name) && !ONE_ARTIST.includes(name.toLowerCase());
