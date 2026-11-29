import { StyleSheet, Text, View } from "react-native";
import { colors } from "@/theme";

export default function Home() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>FinFlow</Text>
      <Text style={styles.subtitle}>Your finances in your pocket.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  title: { fontSize: 32, fontWeight: "700", color: colors.primary },
  subtitle: { marginTop: 8, fontSize: 16, color: colors.muted },
});
