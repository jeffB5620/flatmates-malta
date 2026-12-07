// iOS 27 refuses to launch apps that don't use the scene life cycle. Expo ships the scene
// delegate (ExpoAppSceneDelegate) but its SDK 57 template doesn't switch it on, so this
// plugin does: the scene delegate creates the window and starts React Native into it.
// Remove once `npx expo prebuild` produces a scene-based AppDelegate by itself.
const { withAppDelegate, withInfoPlist } = require('@expo/config-plugins');

const START_BLOCK =
  /#if os\(iOS\) \|\| os\(tvOS\)\s*window = UIWindow\(frame: UIScreen\.main\.bounds\)\s*factory\.startReactNative\([\s\S]*?\)\s*#endif\s*/;

function patchAppDelegate(src) {
  if (src.includes('ExpoReactNativeFactoryProvider')) return src;
  if (!START_BLOCK.test(src)) throw new Error('withSceneLifecycle: AppDelegate.swift no longer looks as expected');
  return (
    src
      .replace(
        'class AppDelegate: ExpoAppDelegate {',
        'class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {',
      )
      .replace(START_BLOCK, '    // The scene delegate below creates the window and starts React Native.\n\n    ') +
    '\n// Starts React Native in each window scene (iOS 27 requires the scene life cycle).\nclass SceneDelegate: ExpoAppSceneDelegate {}\n'
  );
}

module.exports = function withSceneLifecycle(config) {
  config = withAppDelegate(config, (c) => {
    if (c.modResults.language !== 'swift') throw new Error('withSceneLifecycle expects a Swift AppDelegate');
    c.modResults.contents = patchAppDelegate(c.modResults.contents);
    return c;
  });
  return withInfoPlist(config, (c) => {
    c.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          {
            UISceneConfigurationName: 'Default Configuration',
            UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).SceneDelegate',
          },
        ],
      },
    };
    return c;
  });
};
