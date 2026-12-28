import SoundMeter from '../../modules/sound-meter';

// Waits a moment. Android stops JavaScript's own timers while the app is in the
// background, so this lets native code do the waiting: the music has to go
// on with the screen off too.
export const wait = (ms: number): Promise<void> =>
  SoundMeter?.wait
    ? SoundMeter.wait(ms)
    : new Promise(done => setTimeout(done, ms));
