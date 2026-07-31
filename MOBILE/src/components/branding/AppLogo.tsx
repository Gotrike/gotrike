import React from 'react';
import { View, Image } from 'react-native';
import { appLogo, logoVariantConfig, type LogoVariant } from '../../config/branding';

interface AppLogoProps {
  variant?: LogoVariant;
}

export default function AppLogo({ variant = 'auth' }: AppLogoProps) {
  const config = logoVariantConfig[variant];

  if (config.useCircle) {
    const circleSize = config.circleSize ?? config.width;
    const imageSize = config.imageInset ?? config.width;
    return (
      <View
        style={{
          backgroundColor: '#ffffff',
          width: circleSize,
          height: circleSize,
          borderRadius: circleSize / 2,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Image
          source={appLogo}
          style={{ width: imageSize, height: imageSize }}
          resizeMode="contain"
        />
      </View>
    );
  }

  return (
    <Image
      source={appLogo}
      style={{ width: config.width, height: config.height }}
      resizeMode="contain"
    />
  );
}
