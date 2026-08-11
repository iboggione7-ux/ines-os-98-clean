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
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetAboutBioQueryKey,
  useGetAboutBio,
  usePutAboutBio,
} from '@workspace/api-client-react';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useColors } from '@/hooks/useColors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function EditAboutBioScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const { data, isLoading } = useGetAboutBio();

  // Initialise fields once data arrives
  const [bioEs, setBioEs] = useState<string | null>(null);
  const [bioEn, setBioEn] = useState<string | null>(null);
  const [messengerReplyEs, setMessengerReplyEs] = useState<string | null>(null);
  const [messengerReplyEn, setMessengerReplyEn] = useState<string | null>(null);
  const [initialised, setInitialised] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Populate state when API data first loads
  React.useEffect(() => {
    if (!initialised && data !== undefined) {
      setBioEs(data.bioEs ?? '');
      setBioEn(data.bioEn ?? '');
      setMessengerReplyEs(data.messengerReplyEs ?? '');
      setMessengerReplyEn(data.messengerReplyEn ?? '');
      setInitialised(true);
    }
  }, [data, initialised]);

  const { mutateAsync, isPending } = usePutAboutBio();

  const handleSave = async () => {
    setErrorMsg('');
    try {
      await mutateAsync({
        data: {
          bioEs: (bioEs ?? '').trim(),
          bioEn: (bioEn ?? '').trim(),
          messengerReplyEs: (messengerReplyEs ?? '').trim(),
          messengerReplyEn: (messengerReplyEn ?? '').trim(),
        },
      });
      await queryClient.invalidateQueries({
        queryKey: getGetAboutBioQueryKey(),
      });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch {
      setErrorMsg('No se pudo guardar. Inténtalo de nuevo.');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  if (isLoading || !initialised) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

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
          About Me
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
        {/* Bio — Spanish */}
        <View style={styles.fieldBlock}>
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>
              Bio · Español
            </Text>
            {(bioEs ?? '').trim() !== '' && (
              <Pressable
                onPress={() => setBioEs('')}
                style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
                hitSlop={8}
                testID="clear-bio-es"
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
            value={bioEs ?? ''}
            onChangeText={setBioEs}
            placeholder="Escribe tu bio en español…"
            placeholderTextColor={colors.mutedForeground}
            multiline
            numberOfLines={5}
            textAlignVertical="top"
            autoCorrect
            testID="input-bio-es"
          />
        </View>

        {/* Bio — English */}
        <View style={styles.fieldBlock}>
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>
              Bio · English
            </Text>
            {(bioEn ?? '').trim() !== '' && (
              <Pressable
                onPress={() => setBioEn('')}
                style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
                hitSlop={8}
                testID="clear-bio-en"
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
            value={bioEn ?? ''}
            onChangeText={setBioEn}
            placeholder="Write your bio in English…"
            placeholderTextColor={colors.mutedForeground}
            multiline
            numberOfLines={5}
            textAlignVertical="top"
            autoCorrect
            testID="input-bio-en"
          />
        </View>

        {/* Divider */}
        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        {/* Messenger auto-reply — Spanish */}
        <View style={styles.fieldBlock}>
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>
              Messenger · Español
            </Text>
            {(messengerReplyEs ?? '').trim() !== '' && (
              <Pressable
                onPress={() => setMessengerReplyEs('')}
                style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
                hitSlop={8}
                testID="clear-messenger-es"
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
            value={messengerReplyEs ?? ''}
            onChangeText={setMessengerReplyEs}
            placeholder="Respuesta automática del Messenger en español…"
            placeholderTextColor={colors.mutedForeground}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            autoCorrect
            testID="input-messenger-es"
          />
        </View>

        {/* Messenger auto-reply — English */}
        <View style={styles.fieldBlock}>
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>
              Messenger · English
            </Text>
            {(messengerReplyEn ?? '').trim() !== '' && (
              <Pressable
                onPress={() => setMessengerReplyEn('')}
                style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
                hitSlop={8}
                testID="clear-messenger-en"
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
            value={messengerReplyEn ?? ''}
            onChangeText={setMessengerReplyEn}
            placeholder="Messenger auto-reply in English…"
            placeholderTextColor={colors.mutedForeground}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            autoCorrect
            testID="input-messenger-en"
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
  loading: {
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
  inputMultiline: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    lineHeight: 22,
    minHeight: 120,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 4,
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
