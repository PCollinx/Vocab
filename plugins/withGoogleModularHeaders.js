const { withPodfile } = require('expo/config-plugins');

/**
 * Google Sign-In depends on AppCheckCore. From 11.3 it is a Swift pod that
 * imports GoogleUtilities and RecaptchaInterop, which don't define modules,
 * so `pod install` refuses to link it as a static library. Turning on
 * modular headers for those two pods (instead of use_frameworks!, which
 * would change how every pod is linked) lets it build.
 */
const MARKER = '# withGoogleModularHeaders';
const PODS = ['GoogleUtilities', 'RecaptchaInterop'];

module.exports = function withGoogleModularHeaders(config) {
  return withPodfile(config, (cfg) => {
    const podfile = cfg.modResults;
    if (podfile.contents.includes(MARKER)) return cfg;
    const lines = PODS.map((name) => `  pod '${name}', :modular_headers => true`).join('\n');
    // Inside the app target, right after use_expo_modules!
    podfile.contents = podfile.contents.replace(
      /(\n\s*use_expo_modules!\n)/,
      `$1  ${MARKER}\n${lines}\n`
    );
    if (!podfile.contents.includes(MARKER)) {
      throw new Error('withGoogleModularHeaders: could not find use_expo_modules! in the Podfile');
    }
    return cfg;
  });
};
