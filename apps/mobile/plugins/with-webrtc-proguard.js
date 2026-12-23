const { withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

const RULE = '-dontwarn org.webrtc.Dav1dDecoder$Natives';

/**
 * Adds a ProGuard/R8 keep rule for react-native-webrtc's optional Dav1dDecoder$Natives JNI class.
 */
module.exports = function withWebrtcProguard(config) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const proguardPath = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'proguard-rules.pro',
      );
      if (fs.existsSync(proguardPath)) {
        const current = fs.readFileSync(proguardPath, 'utf8');
        if (!current.includes(RULE)) {
          fs.writeFileSync(
            proguardPath,
            `${current.trimEnd()}\n\n# react-native-webrtc optional native Dav1d decoder stub\n${RULE}\n`,
            'utf8',
          );
        }
      }
      return modConfig;
    },
  ]);
};
