import type { MonthlySummaryDto } from "@finflow/shared";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { api } from "@/lib/api";
import { currentMonth, formatMonth, money } from "@/lib/format";
import { colors, radius, spacing } from "@/theme";

/** Income, expenses and net for the current month. Re-fetches when `version` changes. */
export function MonthSummary({ version }: { version: number }) {
  const month = currentMonth();
  const [summary, setSummary] = useState<MonthlySummaryDto | null>(null);

  useEffect(() => {
    api
      .request<MonthlySummaryDto>(`/reports/monthly-summary?month=${month}`)
      .then(setSummary)
      .catch(() => setSummary(null));
  }, [month, version]);

  const stats = [
    { label: "Income", value: summary?.incomeCents, color: colors.income },
    { label: "Expenses", value: summary?.expenseCents, color: colors.text },
    { label: "Net", value: summary?.netCents, color: colors.text },
  ];

  return (
    <View style={styles.card}>
      <Text style={styles.month}>{formatMonth(month)}</Text>
      <View style={styles.stats}>
        {stats.map((stat) => (
          <View
            key={stat.label}
            style={styles.stat}
            accessible
            accessibilityLabel={`${stat.label}: ${stat.value == null ? "loading" : money(stat.value)}`}
          >
            <Text style={styles.label}>{stat.label}</Text>
            <Text
              style={[styles.value, { color: stat.color }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {stat.value == null ? "—" : money(stat.value)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    margin: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  month: { fontSize: 13, color: colors.muted, fontWeight: "500" },
  stats: { flexDirection: "row", gap: spacing.sm },
  stat: { flex: 1, gap: 2 },
  label: { fontSize: 12, color: colors.muted },
  value: { fontSize: 16, fontWeight: "700", fontVariant: ["tabular-nums"] },
});
