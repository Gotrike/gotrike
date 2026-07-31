import { SafeAreaView } from "react-native-safe-area-context";

export default function Screen({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SafeAreaView
      className="flex-1 bg-slate-950"
      edges={["top", "left", "right"]}
    >
      {children}
    </SafeAreaView>
  );
}