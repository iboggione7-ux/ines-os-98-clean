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
  getGetTravelCaptionsQueryKey,
  usePatchTravelCaption,
} from '@workspace/api-client-react';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useColors } from '@/hooks/useColors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function EditTravelCaptionSheet() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const {
    photoId,
    defaultLocationEs,
    defaultLocationEn,
    defaultDateEs,
    defaultDateEn,
  } = useLocalSearchParams<{
    photoId: string;
    defaultLocationEs: string;
    defaultLocationEn: string;
    defaultDateEs: string;
    defaultDateEn: string;
  }>();

  const [locationEs, setLocationEs] = useState(defaultLocationEs ?? '');
  const [locationEn, setLocationEn] = useState(defaultLocationEn ?? '');
  const [dateEs, setDateEs] = useState(defaultDateEs ?? '');
  const [dateEn, setDateEn] = useState(defaultDateEn ?? '');
  const [errorMsg, setErrorMsg] = useState('');

  const { mutateAsync, isPending } = usePatchTravelCaption();

  const handleSave = async () => {
    const id = Number(photoId);
    if (!id) return;
    setErrorMsg('');

    try {
      await mutateAsync({
        data: {
          photoId: id,
          locationEs: locationEs || null,
          locationEn: locationEn || null,
          dateEs: dateEs || null,
          dateEn: dateEn || null,
        },
      });
      await queryClient.invalidateQueries({
        queryKey: getGetTravelCaptionsQueryKey(),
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
          Foto #{photoId}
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
        {/* Spanish location */}
        <View style={styles.fieldBlock}>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>
            Lugar (Español)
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
            value={locationEs}
            onChangeText={setLocationEs}
            placeholder="Ej: París, Francia"
            placeholderTextColor={colors.mutedForeground}
            autoCorrect
            testID="input-location-es"
          />
        </View>

        {/* English location */}
        <View style={styles.fieldBlock}>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>
            Location (English)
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
            value={locationEn}
            onChangeText={setLocationEn}
            placeholder="E.g. Paris, France"
            placeholderTextColor={colors.mutedForeground}
            autoCorrect
            testID="input-location-en"
          />
        </View>

        {/* Spanish date */}
        <View style={styles.fieldBlock}>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>
            Fecha (Español)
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
            value={dateEs}
            onChangeText={setDateEs}
            placeholder="Ej: Verano 2024"
            placeholderTextColor={colors.mutedForeground}
            autoCorrect
            testID="input-date-es"
          />
        </View>

        {/* English date */}
        <View style={styles.fieldBlock}>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>
            Date (English)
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
            value={dateEn}
            onChangeText={setDateEn}
            placeholder="E.g. Summer 2024"
            placeholderTextColor={colors.mutedForeground}
            autoCorrect
            testID="input-date-en"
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
