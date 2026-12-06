const { getDefaultConfig } = require('expo/metro-config');
const fs = require('fs');
const path = require('path');

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// 1. Watch all files within the monorepo
config.watchFolders = [monorepoRoot];

// 2. Let Metro know where to resolve packages and in what order
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules'),
];

// 3. Pin React to apps/mobile/node_modules/react so hoisted packages (e.g. react-native)
//    do not resolve React 18 from monorepoRoot/node_modules/react.
const mobileReactRoot = path.resolve(projectRoot, 'node_modules', 'react');
if (fs.existsSync(mobileReactRoot)) {
  const defaultResolveRequest = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    if (moduleName === 'react' || moduleName.startsWith('react/')) {
      const mobileContext = {
        ...context,
        originModulePath: path.join(projectRoot, 'package.json'),
      };
      return defaultResolveRequest
        ? defaultResolveRequest(mobileContext, moduleName, platform)
        : mobileContext.resolveRequest(mobileContext, moduleName, platform);
    }
    return defaultResolveRequest
      ? defaultResolveRequest(context, moduleName, platform)
      : context.resolveRequest(context, moduleName, platform);
  };
}

module.exports = config;
