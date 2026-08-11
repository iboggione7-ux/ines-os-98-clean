import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetBehindTheSeamsCreditsQueryKey,
  useGetBehindTheSeamsCredits,
  usePatchBehindTheSeamsCredits,
} from '@workspace/api-client-react';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useColors } from '@/hooks/useColors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// The three editable BTS credit fields (keyed by labelEn, as used by the API)
const BTS_CREDIT_FIELDS: Array<{ key: string; labelEs: string; labelEn: string; defaultValue: string }> = [
  { key: 'Design & intervention', labelEs: 'Diseño de intervención', labelEn: 'Design & intervention', defaultValue: 'Inés María Boggione' },
  { key: 'Photography', labelEs: 'Fotografía', labelEn: 'Photography', defaultValue: 'Inés María Boggione' },
  { key: 'Period', labelEs: 'Período', labelEn: 'Period', defaultValue: '2023–2026' },
];

export default function EditCreditsSheet() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const { data: overrides, isLoading } = useGetBehindTheSeamsCredits();

  // Local state — one string per credit field
  const [values, setValues] = useState<Record<string, string>>({});
  const [initialised, setInitialised] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Initialise once the overrides have loaded
  useEffect(() => {
    if (!initialised && !isLoading) {
      const init: Record<string, string> = {};
      for (const f of BTS_CREDIT_FIELDS) {
        const override = overrides?.[f.key];
        init[f.key] =
          override !== null && override !== undefined ? override : f.defaultValue;
      }
      setValues(init);
      setInitialised(true);
    }
  }, [isLoading, overrides, initialised]);

  const { mutateAsync, isPending } = usePatchBehindTheSeamsCredits();

  const handleSave = async () => {
    setErrorMsg('');

    // Build overrides map: empty string → null (clears override)
    const overridesPayload: Record<string, string | null> = {};
    for (const [k, v] of Object.entries(values)) {
      overridesPayload[k] = v.trim() || null;
    }

    try {
      await mutateAsync({ data: { overrides: overridesPayload } });
      await queryClient.invalidateQueries({
        queryKey: getGetBehindTheSeamsCreditsQueryKey(),
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch {
      setErrorMsg('No se pudo guardar. Inténtalo de nuevo.');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  const setValue = (key: string, val: string) =>
    setValues((prev) => ({ ...prev, [key]: val }));

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background,
          paddingBottom: insets.bottom + (Platform.OS === 'web' ? 34 : 0),
        },
      ]}
    >
      {/* Sheet header */}
      <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
          testID="close-sheet-btn"
        >
          <Feather name="x" size={22} color={colors.mutedForeground} />
        </Pressable>

        <Text style={[styles.sheetTitle, { color: colors.foreground }]}>
          Créditos
        </Text>

        <Pressable
          style={({ pressed }) => [
            styles.saveButton,
            {
              backgroundColor: isPending || isLoading ? colors.muted : colors.primary,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
          onPress={handleSave}
          disabled={isPending || isLoading}
          testID="save-btn"
        >
          {isPending ? (
            <ActivityIndicator size="small" color={colors.primaryForeground} />
          ) : (
            <Feather name="check" size={18} color={colors.primaryForeground} />
          )}
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <KeyboardAwareScrollViewCompat
          bottomOffset={24}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {BTS_CREDIT_FIELDS.map((field) => (
            <View key={field.key} style={styles.fieldBlock}>
              <Text style={[styles.label, { color: colors.mutedForeground }]}>
                {field.labelEs}
              </Text>
              <Text style={[styles.labelEn, { color: colors.mutedForeground }]}>
                {field.labelEn}
              </Text>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.muted,
                    color: colors.foreground,
                    borderColor: colors.border,
                  },
                ]}
                value={values[field.key] ?? ''}
                onChangeText={(v) => setValue(field.key, v)}
                placeholder={field.defaultValue}
                placeholderTextColor={colors.mutedForeground}
                autoCorrect
                testID={`input-${field.key}`}
              />
            </View>
          ))}

          {errorMsg ? (
            <View
              style={[
                styles.errorBanner,
                { backgroundColor: colors.muted, borderColor: colors.destructive },
              ]}
            >
              <Feather name="alert-circle" size={14} color={colors.destructive} />
              <Text style={[styles.errorText, { color: colors.destructive }]}>
                {errorMsg}
              </Text>
            </View>
          ) : null}
        </KeyboardAwareScrollViewCompat>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetTitle: {
    fontSize: 17,
    fontFamily: 'Inter_600SemiBold',
  },
  saveButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: 20,
    gap: 20,
  },
  fieldBlock: {
    gap: 4,
  },
  label: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  labelEn: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    lineHeight: 22,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  errorText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    flex: 1,
  },
});
