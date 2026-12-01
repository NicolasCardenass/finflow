import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { colors, spacing } from "@/theme";

type Option = { value: string; label: string; color?: string };

type Props = {
  label: string;
  options: Option[];
  value: string | null;
  onChange: (value: string) => void;
  error?: string;
};

/** A horizontal row of selectable chips: a lightweight picker for short lists. */
export function ChipSelect({ label, options, value, onChange, error }: Props) {
  return (
    <View style={styles.field}>
      <Text style={styles.label} nativeID={`${label}-label`}>
        {label}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        accessibilityRole="radiogroup"
        accessibilityLabelledBy={`${label}-label`}
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={option.label}
              style={[styles.chip, selected && styles.selected]}
            >
              {option.color ? (
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: option.color },
                    selected && styles.dotSelected,
                  ]}
                />
              ) : null}
              <Text style={[styles.text, selected && styles.selectedText]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  label: { fontSize: 14, fontWeight: "500", color: colors.text },
  row: { gap: spacing.sm, paddingVertical: 2 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: colors.surface,
  },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotSelected: { borderWidth: 1.5, borderColor: "#fff", width: 10, height: 10, borderRadius: 5 },
  text: { fontSize: 14, color: colors.text },
  selectedText: { color: "#fff", fontWeight: "600" },
  error: { fontSize: 12, color: colors.danger },
});
