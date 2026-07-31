import { SafeAreaView } from "react-native-safe-area-context";
import { View } from "react-native";
import { useTheme } from "../../theme/useTheme";

interface Props {
  children: React.ReactNode;
}

export default function SafeContainer({ children }: Props) {
  const { colors } = useTheme();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View className="flex-1">
        {children}
      </View>
    </SafeAreaView>
  );
}