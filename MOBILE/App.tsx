import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import RootNavigator from './src/navigation/RootNavigator';
import ToastHost from './src/components/ui/ToastHost';

import './global.css';

export default function App() {
  return (
    <SafeAreaProvider>
      <RootNavigator />
      <ToastHost />
      <StatusBar style="auto" />
    </SafeAreaProvider>
  );
}
