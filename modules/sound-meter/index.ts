import { requireOptionalNativeModule } from 'expo';

// Our own bit of native code (Kotlin for Android, Swift for iPhone), because
// JavaScript can't read the sound inside a music file. Changing the native
// code needs a new build of the app, not just a reload.

type SoundMeter = {
  // Waits, also with the screen off (see src/utils/wait.ts).
  wait: (ms: number) => Promise<void>;
  // Measures a song file: three numbers for every piece of `seconds` long.
  measure: (
    uri: string,
    seconds: number,
  ) => Promise<{
    power: number[]; // how strong the sound is, 0–1
    tone: number[]; // how high it sounds, in Hz
    bass?: number[]; // how strong the low tones are; not in older builds
  }>;
};

// null when the installed app was built before this code existed.
export default requireOptionalNativeModule<SoundMeter>('SoundMeter');
