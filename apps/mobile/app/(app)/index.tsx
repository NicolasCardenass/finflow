import { router, Stack } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useAuth } from "@/auth/auth-context";
import { Button } from "@/components/button";
import { MonthSummary } from "@/transactions/month-summary";
import { transactionEvents } from "@/transactions/events";
import { TransactionItem } from "@/transactions/transaction-item";
import { useTransactions } from "@/transactions/use-transactions";
import { colors, spacing } from "@/theme";

export default function TransactionsScreen() {
  const { signOut } = useAuth();
  const { items, total, status, refresh, retry, loadMore } = useTransactions();
  // Bumped on pull-to-refresh so the summary card reloads too.
  const [version, setVersion] = useState(0);

  // Reload when a transaction is added elsewhere (e.g. the "new" modal).
  useEffect(
    () =>
      transactionEvents.onChanged(() => {
        setVersion((v) => v + 1);
        refresh();
      }),
    [refresh],
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: "Transactions",
          headerLeft: () => (
            <Pressable onPress={signOut} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.headerAction}>Sign out</Text>
            </Pressable>
          ),
          headerRight: () => (
            <Pressable
              onPress={() => router.push("/new-transaction")}
              accessibilityRole="button"
              accessibilityLabel="Add transaction"
              hitSlop={8}
            >
              <Text style={styles.headerAdd}>＋ Add</Text>
            </Pressable>
          ),
        }}
      />
      {status === "loading" ? (
        <ActivityIndicator
          style={styles.center}
          color={colors.primary}
          accessibilityLabel="Loading transactions"
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <TransactionItem item={item} />}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListHeaderComponent={
            <>
              <MonthSummary version={version} />
              {total > 0 && <Text style={styles.count}>{total} transactions</Text>}
            </>
          }
          ListEmptyComponent={
            status === "error" ? undefined : <Text style={styles.empty}>No transactions yet.</Text>
          }
          ListFooterComponent={
            status === "loadingMore" ? (
              <ActivityIndicator style={styles.footer} color={colors.primary} />
            ) : status === "error" ? (
              <View style={styles.error}>
                <Text style={styles.errorText}>Couldn&apos;t load transactions.</Text>
                <Button title="Try again" variant="secondary" onPress={retry} />
              </View>
            ) : undefined
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          refreshControl={
            <RefreshControl
              refreshing={status === "refreshing"}
              onRefresh={() => {
                setVersion((v) => v + 1);
                refresh();
              }}
              tintColor={colors.primary}
            />
          }
          contentContainerStyle={styles.list}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1 },
  list: { paddingBottom: spacing.xl },
  headerAdd: { color: colors.primaryDark, fontWeight: "700", fontSize: 16, paddingHorizontal: 8 },
  headerAction: {
    color: colors.primaryDark,
    fontWeight: "600",
    fontSize: 15,
    paddingHorizontal: spacing.sm,
  },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 38 },
  count: {
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    fontSize: 13,
    color: colors.muted,
  },
  empty: { textAlign: "center", color: colors.muted, padding: spacing.xl },
  footer: { padding: spacing.lg },
  error: { padding: spacing.lg, gap: spacing.sm, alignItems: "stretch" },
  errorText: { textAlign: "center", color: colors.muted },
});
