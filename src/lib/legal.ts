import * as WebBrowser from 'expo-web-browser';

// The app's pages on jeffbuttigieg.com (text in docs/legal/). The same addresses go in App Store Connect.
export const LEGAL = {
  privacy: 'https://jeffbuttigieg.com/flatmates-malta/privacy/',
  terms: 'https://jeffbuttigieg.com/flatmates-malta/terms/',
  support: 'https://jeffbuttigieg.com/flatmates-malta/',
} as const;

/** Opens one of the pages in a browser sheet inside the app. */
export function openLegal(page: keyof typeof LEGAL) {
  void WebBrowser.openBrowserAsync(LEGAL[page]);
}
