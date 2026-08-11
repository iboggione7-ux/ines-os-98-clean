import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import DraggableFlatList, {
  type RenderItemParams,
  type DragEndParams,
} from 'react-native-draggable-flatlist';
import {
  useGetSustainabilityExperiments,
  usePutSustainabilityExperiment,
  useDeleteSustainabilityExperiment,
  useReorderSustainabilityExperiments,
  getGetSustainabilityExperimentsQueryKey,
  useRequestUploadUrl,
  type SustainabilityExperiment,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/auth';

const DOMAIN = process.env.EXPO_PUBLIC_DOMAIN ?? '';

const SLOT_LABELS = [
  { es: 'Experimento 01', en: 'Experiment 01' },
  { es: 'Experimento 02', en: 'Experiment 02' },
  { es: 'Experimento 03', en: 'Experiment 03' },
  { es: 'Experimento 04', en: 'Experiment 04' },
];

// ---------------------------------------------------------------------------
// Login Screen
// ---------------------------------------------------------------------------

function LoginScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { signIn, isLoading } = useAuth();

  return (
    <View
      style={[
        styles.loginContainer,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0),
          paddingBottom: insets.bottom + (Platform.OS === 'web' ? 34 : 0),
        },
      ]}
    >
      <View style={[styles.loginIcon, { backgroundColor: colors.muted }]}>
        <Feather name="camera" size={36} color={colors.primary} />
      </View>
      <Text style={[styles.loginTitle, { color: colors.foreground }]}>
        Biomateriales
      </Text>
      <Text style={[styles.loginSubtitle, { color: colors.mutedForeground }]}>
        Sustainability Gallery
      </Text>
      <Text style={[styles.loginHint, { color: colors.mutedForeground }]}>
        Inicia sesión para gestionar las fotos de experimentos
      </Text>
      <Pressable
        style={({ pressed }) => [
          styles.loginButton,
          { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
        ]}
        onPress={async () => {
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          await signIn();
        }}
        disabled={isLoading}
      >
        {isLoading ? (
          <ActivityIndicator color={colors.primaryForeground} />
        ) : (
          <>
            <Feather name="log-in" size={18} color={colors.primaryForeground} />
            <Text style={[styles.loginButtonText, { color: colors.primaryForeground }]}>
              Iniciar sesión
            </Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Slot Card (drag-enabled)
// ---------------------------------------------------------------------------

interface SlotCardProps {
  slot: SustainabilityExperiment;
  drag: () => void;
  isActive: boolean;
  onUpload: (slotIndex: number) => void;
  onDelete: (slotIndex: number) => void;
  onEdit: (slot: SustainabilityExperiment) => void;
  isUploading: boolean;
}

function SlotCard({ slot, drag, isActive, onUpload, onDelete, onEdit, isUploading }: SlotCardProps) {
  const colors = useColors();
  const fallbackLabel = SLOT_LABELS[slot.slotIndex];
  const titleEs = slot.titleEs ?? fallbackLabel?.es ?? '';
  const titleEn = slot.titleEn ?? fallbackLabel?.en ?? '';
  const imageUrl = slot.src
    ? slot.src.startsWith('http')
      ? slot.src
      : `https://${DOMAIN}${slot.src}`
    : null;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: isActive ? colors.muted : colors.card,
          borderColor: isActive ? colors.primary : colors.border,
        },
      ]}
    >
      {/* Drag handle */}
      <Pressable
        onLongPress={drag}
        delayLongPress={150}
        style={[styles.dragHandle, { backgroundColor: colors.muted }]}
        hitSlop={8}
      >
        <Feather name="menu" size={16} color={colors.mutedForeground} />
      </Pressable>

      <View style={styles.cardMedia}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.cardImage} contentFit="cover" />
        ) : (
          <View style={[styles.cardPlaceholder, { backgroundColor: colors.muted }]}>
            <Feather name="camera-off" size={28} color={colors.mutedForeground} />
          </View>
        )}
      </View>

      <View style={styles.cardBody}>
        <View style={styles.cardTextBlock}>
          <Text style={[styles.labelEs, { color: colors.foreground }]}>{titleEs}</Text>
          <Text style={[styles.labelEn, { color: colors.mutedForeground }]}>{titleEn}</Text>
          {slot.descEs ? (
            <Text
              style={[styles.descText, { color: colors.mutedForeground }]}
              numberOfLines={2}
            >
              {slot.descEs}
            </Text>
          ) : !imageUrl ? (
            <Text style={[styles.emptyHint, { color: colors.mutedForeground }]}>
              Sin foto — toca ↗ para subir
            </Text>
          ) : null}
        </View>

        <View style={styles.cardActions}>
          {/* Edit title/desc */}
          <Pressable
            style={({ pressed }) => [
              styles.actionBtn,
              { backgroundColor: colors.muted, opacity: pressed ? 0.7 : 1 },
            ]}
            onPress={() => onEdit(slot)}
          >
            <Feather name="edit-2" size={15} color={colors.mutedForeground} />
          </Pressable>

          {/* Upload photo */}
          {isUploading ? (
            <ActivityIndicator color={colors.primary} size="small" style={styles.actionBtn} />
          ) : (
            <Pressable
              style={({ pressed }) => [
                styles.actionBtn,
                { backgroundColor: colors.primary, opacity: pressed ? 0.7 : 1, marginTop: 6 },
              ]}
              onPress={() => onUpload(slot.slotIndex)}
            >
              <Feather name="upload" size={16} color={colors.primaryForeground} />
            </Pressable>
          )}

          {/* Delete photo */}
          {imageUrl && !isUploading && (
            <Pressable
              style={({ pressed }) => [
                styles.actionBtn,
                { backgroundColor: colors.muted, opacity: pressed ? 0.7 : 1, marginTop: 6 },
              ]}
              onPress={() => onDelete(slot.slotIndex)}
            >
              <Feather name="trash-2" size={16} color={colors.mutedForeground} />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Main Screen
// ---------------------------------------------------------------------------

export default function SustainabilityScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [uploadingSlot, setUploadingSlot] = useState<number | null>(null);
  // Local ordered slots state (optimistic reorder)
  const [localSlots, setLocalSlots] = useState<SustainabilityExperiment[]>([]);

  const { data: experiments, isLoading, refetch, isRefetching } = useGetSustainabilityExperiments();
  const { mutateAsync: requestUploadUrl } = useRequestUploadUrl();
  const { mutateAsync: putExperiment } = usePutSustainabilityExperiment();
  const { mutateAsync: deleteExperiment } = useDeleteSustainabilityExperiment();
  const { mutateAsync: reorderExperiments } = useReorderSustainabilityExperiments();

  const invalidate = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: getGetSustainabilityExperimentsQueryKey() });
  }, [queryClient]);

  // Sync local slots when server data arrives
  useEffect(() => {
    if (!experiments) return;
    // Build all 4 slots sorted by sortOrder
    const all = Array.from({ length: 4 }, (_, i) => {
      return experiments.find((e) => e.slotIndex === i) ?? {
        slotIndex: i,
        sortOrder: i,
        src: null,
        titleEs: null,
        titleEn: null,
        descEs: null,
        descEn: null,
        updatedAt: null,
      } as SustainabilityExperiment;
    });
    // Sort by sortOrder returned from server
    all.sort((a, b) => (a.sortOrder ?? a.slotIndex) - (b.sortOrder ?? b.slotIndex));
    setLocalSlots(all);
  }, [experiments]);

  const handleEdit = useCallback(async (slot: SustainabilityExperiment) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const fallback = SLOT_LABELS[slot.slotIndex];
    router.push({
      pathname: '/edit-experiment',
      params: {
        slot: String(slot.slotIndex),
        defaultTitleEs: slot.titleEs ?? fallback?.es ?? '',
        defaultTitleEn: slot.titleEn ?? fallback?.en ?? '',
        defaultDescEs:  slot.descEs ?? '',
        defaultDescEn:  slot.descEn ?? '',
      },
    });
  }, []);

  const handleUpload = useCallback(async (slotIndex: number) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permiso denegado', 'Se necesita acceso a la galería para subir fotos.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsEditing: true,
      aspect: [3, 4],
    });

    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    const uri = asset.uri;
    const fileName = asset.fileName ?? `experiment-${slotIndex}-${Date.now()}.jpg`;
    const contentType = asset.mimeType ?? 'image/jpeg';
    const fileSize = asset.fileSize ?? 1;

    setUploadingSlot(slotIndex);
    try {
      // Step 1: Get presigned upload URL
      const { uploadURL, objectPath } = await requestUploadUrl({
        data: { name: fileName, size: fileSize, contentType },
      });

      // Step 2: Upload the file directly to object storage
      const blob = await (await fetch(uri)).blob();
      const uploadRes = await fetch(uploadURL, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: blob,
      });
      if (!uploadRes.ok) throw new Error(`Upload failed: ${uploadRes.status}`);

      // Step 3: Save the object path to the slot
      await putExperiment({ slot: slotIndex, data: { src: objectPath } });

      await invalidate();
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      console.error('Upload error', err);
      Alert.alert('Error', 'No se pudo subir la foto. Inténtalo de nuevo.');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setUploadingSlot(null);
    }
  }, [requestUploadUrl, putExperiment, invalidate]);

  const handleDelete = useCallback(async (slotIndex: number) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const label = SLOT_LABELS[slotIndex];
    const slot = localSlots.find((s) => s.slotIndex === slotIndex);
    const displayName = slot?.titleEs ?? label?.es ?? `Experimento ${slotIndex + 1}`;
    Alert.alert(
      'Eliminar foto',
      `¿Eliminar la foto del ${displayName}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteExperiment({ slot: slotIndex });
              await invalidate();
              await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } catch {
              Alert.alert('Error', 'No se pudo eliminar la foto.');
            }
          },
        },
      ]
    );
  }, [deleteExperiment, invalidate, localSlots]);

  const handleDragEnd = useCallback(async ({ data }: DragEndParams<SustainabilityExperiment>) => {
    // Optimistically update local order
    setLocalSlots(data);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    try {
      // Build new sortOrder from position in dragged list
      const order = data.map((slot, index) => ({
        slotIndex: slot.slotIndex,
        sortOrder: index,
      }));
      await reorderExperiments({ data: { order } });
      // Server state is now in sync — invalidate to confirm
      await invalidate();
    } catch (err) {
      console.error('Reorder error', err);
      Alert.alert('Error', 'No se pudo guardar el nuevo orden.');
      // Revert to server state
      await invalidate();
    }
  }, [reorderExperiments, invalidate]);

  const renderItem = useCallback(
    ({ item, drag, isActive }: RenderItemParams<SustainabilityExperiment>) => (
      <SlotCard
        slot={item}
        drag={drag}
        isActive={isActive}
        onUpload={handleUpload}
        onDelete={handleDelete}
        onEdit={handleEdit}
        isUploading={uploadingSlot === item.slotIndex}
      />
    ),
    [handleUpload, handleDelete, handleEdit, uploadingSlot],
  );

  if (!user) return <LoginScreen />;

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0),
        },
      ]}
    >
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Biomateriales</Text>
        <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
          Mantén pulsado ≡ para reordenar
        </Text>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <DraggableFlatList
          data={localSlots}
          keyExtractor={(item) => String(item.slotIndex)}
          renderItem={renderItem}
          onDragEnd={handleDragEnd}
          activationDistance={5}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + 24 },
          ]}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
          }
        />
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 22,
    fontFamily: 'Inter_700Bold',
  },
  headerSubtitle: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    marginTop: 2,
  },

  listContent: { padding: 16, gap: 12 },

  card: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    flexDirection: 'row',
    marginBottom: 12,
  },
  dragHandle: {
    width: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardMedia: {
    width: 90,
    height: 120,
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  cardPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  cardTextBlock: {
    flex: 1,
    gap: 3,
  },
  labelEs: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  labelEn: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  descText: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    marginTop: 4,
    lineHeight: 16,
  },
  emptyHint: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    marginTop: 4,
    fontStyle: 'italic',
  },
  cardActions: {
    alignItems: 'center',
  },
  actionBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Login
  loginContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  loginIcon: {
    width: 80,
    height: 80,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  loginTitle: {
    fontSize: 22,
    fontFamily: 'Inter_700Bold',
  },
  loginSubtitle: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
  },
  loginHint: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 8,
  },
  loginButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 8,
  },
  loginButtonText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
});
