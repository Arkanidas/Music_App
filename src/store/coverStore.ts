import { create } from 'zustand';

// A cover made on the "Edit cover" page: a background colour and an icon.
// The colour is stored as a hex code, the icon as its id (the picture is
// looked up in coverOptions.ts). null = not picked.
export type CustomCover = {
  background: string | null; // e.g. "#7A25D0"
  iconId: string | null;
};

type CoverState = {
  covers: Record<string, CustomCover>; // playlist id → its custom cover
  saveCover: (playlistId: string, cover: CustomCover) => void;
};

// Lives in memory for now. Later it can be saved on the phone, or as the
// playlist's cover image on Navidrome.
export const useCoverStore = create<CoverState>()(set => ({
  covers: {},
  saveCover: (playlistId, cover) =>
    set(state => ({ covers: { ...state.covers, [playlistId]: cover } })),
}));
