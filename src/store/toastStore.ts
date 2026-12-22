import { create } from 'zustand';

// The short message at the top of the screen (see Toast.tsx). Any part of
// the app can show one with showToast(…); only one is visible at a time.
export type ToastContent = {
  name: string; // shown in bold; cut off with "…" if it's too long
  message: string; // the rest of the sentence; always shown in full
  target?: string; // bold at the end, e.g. a playlist's name; can be cut off
};

type ToastState = {
  // `id` is new every time, so showing the same text twice still counts as
  // a new toast and restarts its 2.5 seconds.
  toast: (ToastContent & { id: number }) | null;
  showToast: (content: ToastContent) => void;
  hideToast: () => void;
};

let nextId = 1;

export const useToastStore = create<ToastState>()(set => ({
  toast: null,
  showToast: content => set({ toast: { ...content, id: nextId++ } }),
  hideToast: () => set({ toast: null }),
}));
