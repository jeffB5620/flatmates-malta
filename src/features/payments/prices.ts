// Launch prices, shown on the pass screens. Founding-member prices for the first members.
// Once in-app purchase is connected, the price shown comes from the store (it is localised
// and includes VAT), and these are only the fallback. Change prices in App Store Connect and
// Google Play, not here.
export const PRICES = {
  seeker: { label: '€4.99', founding: true },
  host: { label: '€9.99', founding: true },
  /** Host pass for someone with a seeker pass: the difference. */
  upgrade: { label: '€4.99', founding: true },
} as const;
