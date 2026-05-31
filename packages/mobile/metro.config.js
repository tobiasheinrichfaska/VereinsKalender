// Metro config for the Expo app in this monorepo.
// `@vereinskalender/shared` is a sibling package (packages/shared) linked via a
// `file:` dependency, so it lives outside the app dir. Metro only transforms
// files under the project root or an explicit watchFolder — without this it
// fails with "Unable to resolve module @vereinskalender/shared".
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// Watch the whole monorepo so the linked shared package can be transformed.
config.watchFolders = [workspaceRoot];

// Resolve from the app's node_modules first, then the workspace root's.
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

module.exports = config;
