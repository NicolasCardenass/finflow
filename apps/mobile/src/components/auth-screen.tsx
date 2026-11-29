import { Link, type Href } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, radius, spacing } from "@/theme";

type Props = {
  title: string;
  subtitle: string;
  error?: string;
  footer: { text: string; link: string; href: Href };
  children: React.ReactNode;
};

/** Shared frame for the sign-in and sign-up screens. */
export function AuthScreen({ title, subtitle, error, footer, children }: Props) {
  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.brand}>FinFlow</Text>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <Text style={styles.subtitle}>{subtitle}</Text>

          {error ? (
            <View style={styles.alert} accessibilityRole="alert">
              <Text style={styles.alertText}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.form}>{children}</View>

          <Text style={styles.footer}>
            {footer.text}{" "}
            <Link href={footer.href} replace style={styles.link}>
              {footer.link}
            </Link>
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    padding: spacing.lg,
    maxWidth: 480,
    width: "100%",
    alignSelf: "center",
  },
  brand: { fontSize: 18, fontWeight: "700", color: colors.primary, marginBottom: spacing.xl },
  title: { fontSize: 26, fontWeight: "700", color: colors.text },
  subtitle: { marginTop: spacing.xs, fontSize: 15, color: colors.muted },
  alert: {
    marginTop: spacing.lg,
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  alertText: { color: colors.danger, fontSize: 14 },
  form: { marginTop: spacing.lg, gap: spacing.md },
  footer: { marginTop: spacing.lg, textAlign: "center", color: colors.muted, fontSize: 14 },
  link: { color: colors.primaryDark, fontWeight: "600" },
});
