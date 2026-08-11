import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  ScrollView,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import {
  useAddMusicTrack,
  useGetMusicTracks,
  getGetMusicTracksQueryKey,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';

export default function AddTrackScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const params = useLocalSearchParams<{ playlistKey?: string }>();

  // Existing playlist keys for the picker
  const { data: existingTracks = [] } = useGetMusicTracks();
  const existingKeys = Array.from(new Set(existingTracks.map((t) => t.playlistKey))).sort();

  const [playlistKey, setPlaylistKey] = useState(params.playlistKey ?? '');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');

  const { mutateAsync: addTrack, isPending } = useAddMusicTrack();

  const handleSubmit = async () => {
    const key = playlistKey.trim();
    const t = title.trim();
    const a = artist.trim();

    if (!key) {
      Alert.alert('Campo requerido', 'El nombre de la playlist es obligatorio.');
      return;
    }
    if (!t) {
      Alert.alert('Campo requerido', 'El título de la canción es obligatorio.');
      return;
    }
    if (!a) {
      Alert.alert('Campo requerido', 'El artista es obligatorio.');
      return;
    }

    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await addTrack({
        data: {
          playlistKey: key,
          title: t,
          artist: a,
          ...(previewUrl.trim() ? { previewUrl: previewUrl.trim() } : {}),
        },
      });
      await queryClient.invalidateQueries({ queryKey: getGetMusicTracksQueryKey() });
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      Alert.alert('Error', 'No se pudo añadir la canción. Inténtalo de nuevo.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Handle bar */}
      <View style={[styles.handleBar, { backgroundColor: colors.muted }]} />

      <KeyboardAwareScrollViewCompat style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            {
              paddingBottom: insets.bottom + 32,
              paddingTop: Platform.OS === 'web' ? 16 : 8,
            },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Title */}
          <Text style={[styles.screenTitle, { color: colors.foreground }]}>
            Añadir canción
          </Text>

          {/* Playlist key */}
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>
              PLAYLIST
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  color: colors.foreground,
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
              value={playlistKey}
              onChangeText={setPlaylistKey}
              placeholder="Nombre de la playlist"
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {existingKeys.length > 0 && (
              <View style={styles.suggestions}>
                {existingKeys.map((k) => (
                  <Pressable
                    key={k}
                    style={({ pressed }) => [
                      styles.suggestion,
                      {
                        backgroundColor:
                          playlistKey === k ? colors.primary : colors.muted,
                        opacity: pressed ? 0.7 : 1,
                      },
                    ]}
                    onPress={() => setPlaylistKey(k)}
                  >
                    <Text
                      style={[
                        styles.suggestionText,
                        {
                          color:
                            playlistKey === k
                              ? colors.primaryForeground
                              : colors.foreground,
                        },
                      ]}
                    >
                      {k}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          {/* Title */}
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>
              TÍTULO
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  color: colors.foreground,
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
              value={title}
              onChangeText={setTitle}
              placeholder="Nombre de la canción"
              placeholderTextColor={colors.mutedForeground}
              autoCorrect={false}
            />
          </View>

          {/* Artist */}
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>
              ARTISTA
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  color: colors.foreground,
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
              value={artist}
              onChangeText={setArtist}
              placeholder="Nombre del artista"
              placeholderTextColor={colors.mutedForeground}
              autoCorrect={false}
            />
          </View>

          {/* Preview URL */}
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>
              URL DE VISTA PREVIA{' '}
              <Text style={[styles.optional, { color: colors.mutedForeground }]}>
                (opcional)
              </Text>
            </Text>
            <TextInput
              style={[
                styles.input,
                {
                  color: colors.foreground,
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                },
              ]}
              value={previewUrl}
              onChangeText={setPreviewUrl}
              placeholder="https://…"
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
          </View>

          {/* Submit */}
          <Pressable
            style={({ pressed }) => [
              styles.submitBtn,
              {
                backgroundColor: colors.primary,
                opacity: pressed || isPending ? 0.7 : 1,
              },
            ]}
            onPress={handleSubmit}
            disabled={isPending}
          >
            {isPending ? (
              <ActivityIndicator color={colors.primaryForeground} />
            ) : (
              <>
                <Feather name="plus" size={16} color={colors.primaryForeground} />
                <Text style={[styles.submitBtnText, { color: colors.primaryForeground }]}>
                  Añadir canción
                </Text>
              </>
            )}
          </Pressable>

          {/* Cancel */}
          <Pressable
            style={({ pressed }) => [styles.cancelBtn, { opacity: pressed ? 0.6 : 1 }]}
            onPress={() => router.back()}
          >
            <Text style={[styles.cancelBtnText, { color: colors.mutedForeground }]}>
              Cancelar
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAwareScrollViewCompat>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 4,
  },
  content: {
    paddingHorizontal: 20,
    gap: 4,
  },
  screenTitle: {
    fontSize: 20,
    fontFamily: 'Inter_700Bold',
    marginBottom: 16,
    marginTop: 8,
  },
  field: {
    marginBottom: 16,
    gap: 6,
  },
  label: {
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 0.5,
  },
  optional: {
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
  },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
  },
  suggestions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  suggestion: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  suggestionText: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 8,
  },
  submitBtnText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  cancelBtn: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  cancelBtnText: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
  },
});
