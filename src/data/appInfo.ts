import packageJson from '../../package.json';

// The app's version, shown at the bottom of Settings. It's read from
// package.json, so there's one place to change it. Before pushing a new
// release, raise it with e.g. `npm version patch` (1.0.0 → 1.0.1), and keep
// versionName in android/app/build.gradle the same.
export const APP_VERSION: string = packageJson.version;
