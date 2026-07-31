const googleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? '';

/** @param {{ config: import('@expo/config-types').ExpoConfig }} param0 */
module.exports = ({ config }) => ({
  ...config,
  owner: 'gotrikes-team',
  extra: {
    ...config.extra,
    eas: {
      projectId: '62bc060d-0417-4901-b11f-a6d5323cce66',
    },
  },
  android: {
    ...config.android,
    config: {
      ...config.android?.config,
      googleMaps: {
        apiKey: googleMapsApiKey,
      },
    },
  },
  ios: {
    ...config.ios,
    config: {
      ...config.ios?.config,
      googleMapsApiKey,
    },
  },
});
