// Expo's default Metro config, plus one build-time guard for the INTERNAL Braj Atlas bundle.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// The internal atlas bundle holds permission-pending (restricted) records. A runtime check alone is not
// enough: Metro bundles every static `require`, so a production build made on a machine that has the
// generated file would ship it. This guard fails closed: the file is bundled only for an explicit
// dev or staging build; otherwise the require resolves to an empty module.
const INTERNAL_ATLAS = 'atlas-internal.generated.json';
const appEnv = (process.env.EXPO_PUBLIC_APP_ENV ?? '').trim();
const includeInternalAtlas = appEnv === 'dev' || appEnv === 'staging';

if (!includeInternalAtlas) {
  const upstream = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    if (moduleName.endsWith(INTERNAL_ATLAS)) return { type: 'empty' };
    return upstream ? upstream(context, moduleName, platform) : context.resolveRequest(context, moduleName, platform);
  };
}
// Separate caches for builds with and without the internal bundle.
config.cacheVersion = `${config.cacheVersion ?? ''}|internal-atlas:${includeInternalAtlas}`;

module.exports = config;
