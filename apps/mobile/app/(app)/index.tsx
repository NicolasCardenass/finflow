import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/button";
import { colors, spacing } from "@/theme";

export default function Home() {
  const { user, signOut } = useAuth();
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.content}>
        <Text style={styles.muted}>Signed in as {user?.email}</Text>
        <Text style={styles.title} accessibilityRole="header">
          Hi, {user?.name.split(" ")[0]} 👋
        </Text>
        <Button title="Sign out" variant="secondary" onPress={signOut} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, padding: spacing.lg, gap: spacing.md, justifyContent: "center" },
  muted: { color: colors.muted },
  title: { fontSize: 26, fontWeight: "700", color: colors.text },
});
