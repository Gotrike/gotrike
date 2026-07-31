import React, { useEffect } from 'react';
import { View, Image, Text } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
  Extrapolate,
  runOnJS,
} from 'react-native-reanimated';

interface SplashScreenProps {
  onAnimationComplete: () => void;
}

export default function SplashScreen({ onAnimationComplete }: SplashScreenProps) {
  const animationProgress = useSharedValue(0);

  useEffect(() => {
    animationProgress.value = withTiming(1, { duration: 2000 }, (finished) => {
      if (finished) {
        runOnJS(onAnimationComplete)();
      }
    });
  }, [animationProgress, onAnimationComplete]);

  const logoAnimatedStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      animationProgress.value,
      [0, 0.5, 1],
      [0, 1, 1],
      Extrapolate.CLAMP
    );

    const scale = interpolate(
      animationProgress.value,
      [0, 0.7, 1],
      [0.8, 1.05, 1],
      Extrapolate.CLAMP
    );

    return {
      opacity,
      transform: [{ scale }],
    };
  });

  const textAnimatedStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      animationProgress.value,
      [0.4, 0.8, 1],
      [0, 1, 1],
      Extrapolate.CLAMP
    );

    const translateY = interpolate(
      animationProgress.value,
      [0.4, 1],
      [20, 0],
      Extrapolate.CLAMP
    );

    return {
      opacity,
      transform: [{ translateY }],
    };
  });

  return (
    <View className="flex-1 items-center justify-center bg-white">
      <Animated.View style={logoAnimatedStyle}>
        <Image
          source={require('@/../assets/images/splash-logo.png')}
          className="h-48 w-48"
          resizeMode="contain"
        />
      </Animated.View>

      <Animated.View style={textAnimatedStyle} className="mt-8 items-center">
        <Text className="text-4xl font-bold text-gray-900">GOTrike</Text>
        <Text className="mt-2 text-lg text-gray-600">Your ride, your choice</Text>
      </Animated.View>
    </View>
  );
}
