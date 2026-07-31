import { ImageSourcePropType } from 'react-native';

/** Set EXPO_PUBLIC_APP_ENV=production for production builds / EAS */
export const isProductionApp = process.env.EXPO_PUBLIC_APP_ENV === 'production';

export const appLogo: ImageSourcePropType = isProductionApp
  ? require('../../assets/images/main-logo.png')
  : require('../../assets/images/logo-nobg.png');

export const splashLogo: ImageSourcePropType = isProductionApp
  ? require('../../assets/images/main-logo.png')
  : require('../../assets/images/splash-logo.png');

export type LogoVariant = 'auth' | 'splash' | 'header';

export const logoVariantConfig: Record<
  LogoVariant,
  {
    width: number;
    height: number;
    useCircle: boolean;
    circleSize?: number;
    imageInset?: number;
  }
> = isProductionApp
  ? {
      auth: { width: 260, height: 110, useCircle: false },
      splash: { width: 280, height: 120, useCircle: false },
      header: { width: 52, height: 52, useCircle: false },
    }
  : {
      auth: { width: 80, height: 80, useCircle: true, circleSize: 96, imageInset: 80 },
      splash: { width: 192, height: 192, useCircle: false },
      header: { width: 44, height: 44, useCircle: false },
    };
