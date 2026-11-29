import type { TransactionDto } from "@finflow/shared";
import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { formatDay, money } from "@/lib/format";
import { colors, spacing } from "@/theme";

export const TransactionItem = memo(function TransactionItem({ item }: { item: TransactionDto }) {
  const income = item.kind === "income";
  const category = item.category?.name ?? "Uncategorized";
  const amount = `${income ? "+" : "−"}${money(item.amountCents)}`;
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${item.description}, ${category}, ${income ? "income" : "expense"} ${money(item.amountCents)}, ${formatDay(item.occurredOn)}`}
    >
      <View style={[styles.dot, { backgroundColor: item.category?.color ?? "#94a3b8" }]} />
      <View style={styles.body}>
        <Text style={styles.description} numberOfLines={1}>
          {item.description}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {category} · {item.account.name}
        </Text>
      </View>
      <View style={styles.end}>
        <Text style={[styles.amount, income && styles.income]}>{amount}</Text>
        <Text style={styles.meta}>{formatDay(item.occurredOn)}</Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  body: { flex: 1, gap: 2 },
  description: { fontSize: 15, fontWeight: "500", color: colors.text },
  meta: { fontSize: 12, color: colors.muted },
  end: { alignItems: "flex-end", gap: 2 },
  amount: { fontSize: 15, fontWeight: "600", color: colors.text, fontVariant: ["tabular-nums"] },
  income: { color: colors.income },
});
