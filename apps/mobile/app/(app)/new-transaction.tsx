import {
  createTransactionSchema,
  parseMoneyInput,
  type AccountDto,
  type CategoryDto,
  type TransactionDto,
} from "@finflow/shared";
import { router, Stack } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Button } from "@/components/button";
import { ChipSelect } from "@/components/chip-select";
import { TextField } from "@/components/text-field";
import { api } from "@/lib/api";
import { ApiError } from "@/lib/api-client";
import { isoDay, parseBrazilianDate, toBrazilianDate } from "@/transactions/dates";
import { transactionEvents } from "@/transactions/events";
import { colors, radius, spacing } from "@/theme";

type Kind = TransactionDto["kind"];
type Errors = Record<string, string>;

const API_TO_FORM: Record<string, string> = { amountCents: "amount", occurredOn: "date" };

export default function NewTransactionScreen() {
  const [accounts, setAccounts] = useState<AccountDto[] | null>(null);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [kind, setKind] = useState<Kind>("expense");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(toBrazilianDate(isoDay()));
  const [accountId, setAccountId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([api.request<AccountDto[]>("/accounts"), api.request<CategoryDto[]>("/categories")])
      .then(([accountList, categoryList]) => {
        const active = accountList.filter((account) => !account.archived);
        setAccounts(active);
        setAccountId(active[0]?.id ?? null);
        setCategories(categoryList);
      })
      .catch(() => setError("Couldn't load your accounts. Pull back and try again."));
  }, []);

  const categoryOptions = categories
    .filter((category) => category.kind === kind)
    .map((category) => ({ value: category.id, label: category.name, color: category.color }));

  /** Update a field and clear its error, so stale messages don't linger. */
  const edit =
    <T,>(setter: (value: T) => void, field: string) =>
    (value: T) => {
      setter(value);
      setErrors(({ [field]: _removed, ...rest }) => rest);
    };

  async function save() {
    setError(undefined);
    const amountCents = parseMoneyInput(amount);
    const occurredOn = parseBrazilianDate(date);
    const local: Errors = {};
    if (amountCents === null) local.amount = "Enter an amount such as 59,90";
    if (!occurredOn) local.date = "Use the format DD/MM/YYYY";

    const parsed = createTransactionSchema.safeParse({
      kind,
      amountCents: amountCents ?? 0,
      description,
      occurredOn: occurredOn ?? "",
      accountId,
      categoryId,
      notes: null,
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]);
        local[API_TO_FORM[key] ?? key] ??= issue.message;
      }
    }
    setErrors(local);
    if (!parsed.success || Object.keys(local).length > 0) return;

    setSaving(true);
    try {
      await api.request<TransactionDto>("/transactions", {
        method: "POST",
        body: JSON.stringify(parsed.data),
      });
      transactionEvents.emitChanged();
      router.back();
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.status < 500
          ? caught.message
          : "Couldn't save the transaction. Check your connection and try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: "New transaction", presentation: "modal" }} />
      {accounts === null && !error ? (
        <ActivityIndicator style={styles.loading} color={colors.primary} />
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.flex}
        >
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            {error ? (
              <View style={styles.alert} accessibilityRole="alert">
                <Text style={styles.alertText}>{error}</Text>
              </View>
            ) : null}

            <ChipSelect
              label="Type"
              value={kind}
              onChange={(value) => {
                setKind(value as Kind);
                setCategoryId(null); // categories differ per type
              }}
              options={[
                { value: "expense", label: "Expense" },
                { value: "income", label: "Income" },
              ]}
            />
            <TextField
              label="Amount (R$)"
              value={amount}
              onChangeText={edit(setAmount, "amount")}
              error={errors.amount}
              placeholder="0,00"
              keyboardType="decimal-pad"
              autoFocus
            />
            <TextField
              label="Description"
              value={description}
              onChangeText={edit(setDescription, "description")}
              error={errors.description}
              maxLength={140}
              placeholder="e.g. Supermarket"
            />
            <TextField
              label="Date"
              value={date}
              onChangeText={edit(setDate, "date")}
              error={errors.date}
              hint="DD/MM/YYYY"
              keyboardType="numbers-and-punctuation"
            />
            <ChipSelect
              label="Account"
              value={accountId}
              onChange={edit(setAccountId, "accountId")}
              error={errors.accountId}
              options={(accounts ?? []).map((account) => ({
                value: account.id,
                label: account.name,
              }))}
            />
            <ChipSelect
              label="Category"
              value={categoryId}
              onChange={(value) => setCategoryId(value === categoryId ? null : value)}
              error={errors.categoryId}
              options={categoryOptions}
            />
            <Button title="Add transaction" onPress={save} loading={saving} />
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  alert: { padding: 12, borderRadius: radius.md, backgroundColor: colors.dangerSoft },
  alertText: { color: colors.danger, fontSize: 14 },
});
