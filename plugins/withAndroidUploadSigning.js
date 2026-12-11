// Signs Android release builds with the Google Play upload key, so `npx expo prebuild` doesn't
// lose it. The key and its password never go in this repository: they are read from
// ~/.gradle/gradle.properties (FLATMATES_UPLOAD_STORE_FILE, _KEY_ALIAS, _STORE_PASSWORD,
// _KEY_PASSWORD). Without them, release builds fall back to the debug key, as Expo's template does.
const { withAppBuildGradle } = require('@expo/config-plugins');

const RELEASE_CONFIG = `
        release {
            if (project.hasProperty('FLATMATES_UPLOAD_STORE_FILE')) {
                storeFile file(FLATMATES_UPLOAD_STORE_FILE)
                storePassword FLATMATES_UPLOAD_STORE_PASSWORD
                keyAlias FLATMATES_UPLOAD_KEY_ALIAS
                keyPassword FLATMATES_UPLOAD_KEY_PASSWORD
            }
        }`;

function patch(src) {
  if (src.includes('FLATMATES_UPLOAD_STORE_FILE')) return src;
  const debugConfig = /(signingConfigs\s*\{\s*debug\s*\{[^}]*\})/;
  if (!debugConfig.test(src)) throw new Error('withAndroidUploadSigning: signingConfigs block not found');
  src = src.replace(debugConfig, `$1${RELEASE_CONFIG}`);
  // In buildTypes.release, use the upload key when it's there.
  const releaseUsesDebug = /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/;
  if (!releaseUsesDebug.test(src)) throw new Error('withAndroidUploadSigning: release signingConfig not found');
  return src.replace(
    releaseUsesDebug,
    "$1signingConfig project.hasProperty('FLATMATES_UPLOAD_STORE_FILE') ? signingConfigs.release : signingConfigs.debug",
  );
}

module.exports = (config) =>
  withAppBuildGradle(config, (mod) => {
    mod.modResults.contents = patch(mod.modResults.contents);
    return mod;
  });
