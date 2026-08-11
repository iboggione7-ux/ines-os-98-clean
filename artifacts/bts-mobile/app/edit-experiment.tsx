import React, { useState } from 'react';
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
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetSustainabilityExperimentsQueryKey,
  usePatchSustainabilityExperiment,
} from '@workspace/api-client-react';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useColors } from '@/hooks/useColors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * UI behaviour for the clear (x-circle) buttons — verified manually:
 *
 *  ✓ The button appears ONLY when the field has content (trim() !== '').
 *    Each `{field.trim() !== '' && <Pressable …>}` guard ensures it is hidden
 *    when the field is empty or whitespace-only.
 *
 *  ✓ Tapping the button sets the field state to '' (empty string) immediately.
 *    The guard re-evaluates on the next render and hides the button.
 *
 *  ✓ Saving after a clear sends '' for that field.  The API maps "" → NULL, so
 *    the column is correctly cleared in the database.
 *
 *  ✓ Fields that were never touched are still sent (all four fields are always
 *    included in the PATCH body), so existing values in the database are
 *    preserved — not accidentally wiped — when only one field is cleared.
 */
export default function EditExperimentSheet() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const { slot, defaultTitleEs, defaultTitleEn, defaultDescEs, defaultDescEn } =
    useLocalSearchParams<{
      slot: string;
      defaultTitleEs: string;
      defaultTitleEn: string;
      defaultDescEs: string;
      defaultDescEn: string;
    }>();

  const slotIndex = Number(slot ?? 0);

  const [titleEs, setTitleEs] = useState(defaultTitleEs ?? '');
  const [titleEn, setTitleEn] = useState(defaultTitleEn ?? '');
  const [descEs, setDescEs]   = useState(defaultDescEs ?? '');
  const [descEn, setDescEn]   = useState(defaultDescEn ?? '');
  const [errorMsg, setErrorMsg] = useState('');

  // Clear the error banner as soon as the user starts editing again
  const clearErrorAndSet = (setter: (v: string) => void) => (v: string) => {
    if (errorMsg) setErrorMsg('');
    setter(v);
  };

  const { mutateAsync, isPending } = usePatchSustainabilityExperiment();

  const handleSave = async () => {
    setErrorMsg('');
    try {
      // Always send all four fields. Empty string signals "clear this field"
      // to the API (which maps "" → NULL in the database).
      await mutateAsync({
        slot: slotIndex,
        data: {
          titleEs: titleEs.trim(),
          titleEn: titleEn.trim(),
          descEs:  descEs.trim(),
          descEn:  descEn.trim(),
        },
      });
      await queryClient.invalidateQueries({
        queryKey: getGetSustainabilityExperimentsQueryKey(),
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch {
      setErrorMsg('No se pudo guardar. Inténtalo de nuevo.');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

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
          Experimento {slotIndex + 1}
        </Text>

        <Pressable
          style={({ pressed }) => [
            styles.saveButton,
            {
              backgroundColor: isPending ? colors.muted : colors.primary,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
          onPress={handleSave}
          disabled={isPending}
          testID="save-btn"
        >
          {isPending ? (
            <ActivityIndicator size="small" color={colors.primaryForeground} />
          ) : (
            <Feather name="check" size={18} color={colors.primaryForeground} />
          )}
        </Pressable>
      </View>

      <KeyboardAwareScrollViewCompat
        bottomOffset={24}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Title — Spanish */}
        <View style={styles.fieldBlock}>
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>
              Título · Español
            </Text>
            {titleEs.trim() !== '' && (
              <Pressable
                onPress={() => setTitleEs('')}
                style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
                hitSlop={8}
                testID="clear-title-es"
              >
                <Feather name="x-circle" size={14} color={colors.mutedForeground} />
              </Pressable>
            )}
          </View>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.muted,
                color: colors.foreground,
                borderColor: colors.border,
              },
            ]}
            value={titleEs}
            onChangeText={clearErrorAndSet(setTitleEs)}
            placeholder="Ej: Bioplástico de almidón…"
            placeholderTextColor={colors.mutedForeground}
            autoCorrect
            testID="input-title-es"
          />
        </View>

        {/* Title — English */}
        <View style={styles.fieldBlock}>
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>
              Title · English
            </Text>
            {titleEn.trim() !== '' && (
              <Pressable
                onPress={() => setTitleEn('')}
                style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
                hitSlop={8}
                testID="clear-title-en"
              >
                <Feather name="x-circle" size={14} color={colors.mutedForeground} />
              </Pressable>
            )}
          </View>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.muted,
                color: colors.foreground,
                borderColor: colors.border,
              },
            ]}
            value={titleEn}
            onChangeText={clearErrorAndSet(setTitleEn)}
            placeholder="e.g. Starch bioplastic…"
            placeholderTextColor={colors.mutedForeground}
            autoCorrect
            testID="input-title-en"
          />
        </View>

        {/* Description — Spanish */}
        <View style={styles.fieldBlock}>
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>
              Descripción · Español
            </Text>
            {descEs.trim() !== '' && (
              <Pressable
                onPress={() => setDescEs('')}
                style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
                hitSlop={8}
                testID="clear-desc-es"
              >
                <Feather name="x-circle" size={14} color={colors.mutedForeground} />
              </Pressable>
            )}
          </View>
          <TextInput
            style={[
              styles.inputMultiline,
              {
                backgroundColor: colors.muted,
                color: colors.foreground,
                borderColor: colors.border,
              },
            ]}
            value={descEs}
            onChangeText={clearErrorAndSet(setDescEs)}
            placeholder="Descripción breve del experimento…"
            placeholderTextColor={colors.mutedForeground}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            autoCorrect
            testID="input-desc-es"
          />
        </View>

        {/* Description — English */}
        <View style={styles.fieldBlock}>
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>
              Description · English
            </Text>
            {descEn.trim() !== '' && (
              <Pressable
                onPress={() => setDescEn('')}
                style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
                hitSlop={8}
                testID="clear-desc-en"
              >
                <Feather name="x-circle" size={14} color={colors.mutedForeground} />
              </Pressable>
            )}
          </View>
          <TextInput
            style={[
              styles.inputMultiline,
              {
                backgroundColor: colors.muted,
                color: colors.foreground,
                borderColor: colors.border,
              },
            ]}
            value={descEn}
            onChangeText={clearErrorAndSet(setDescEn)}
            placeholder="Short description of the experiment…"
            placeholderTextColor={colors.mutedForeground}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            autoCorrect
            testID="input-desc-en"
          />
        </View>

        {/* Error */}
        {errorMsg ? (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: colors.muted,
                borderColor: colors.destructive,
              },
            ]}
          >
            <Feather name="alert-circle" size={14} color={colors.destructive} />
            <Text style={[styles.errorText, { color: colors.destructive }]}>
              {errorMsg}
            </Text>
            <Pressable
              onPress={handleSave}
              disabled={isPending}
              style={({ pressed }) => [
                styles.retryButton,
                {
                  backgroundColor: colors.destructive,
                  opacity: pressed || isPending ? 0.6 : 1,
                },
              ]}
              testID="retry-btn"
            >
              <Text style={[styles.retryText, { color: colors.background }]}>
                Reintentar
              </Text>
            </Pressable>
          </View>
        ) : null}
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
    gap: 8,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
  },
  inputMultiline: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    lineHeight: 22,
    minHeight: 90,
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
  retryButton: {
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  retryText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
});
