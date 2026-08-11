import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import DraggableFlatList, {
  type RenderItemParams,
  ScaleDecorator,
} from 'react-native-draggable-flatlist';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import {
  useGetMaterialLabCards,
  usePutMaterialLabCard,
  useDeleteMaterialLabCardPhoto,
  useGetMaterialLabGallery,
  useAddMaterialLabGalleryPhoto,
  useDeleteMaterialLabGalleryPhoto,
  useReorderMaterialLabGallery,
  getGetMaterialLabCardsQueryKey,
  getGetMaterialLabGalleryQueryKey,
  useRequestUploadUrl,
  type MaterialLabCard,
  type MaterialLabGalleryEntry,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/auth';

const DOMAIN = process.env.EXPO_PUBLIC_DOMAIN ?? '';

// ---------------------------------------------------------------------------
// Card key config
// ---------------------------------------------------------------------------

const CARD_CONFIG: { key: string; labelEs: string; labelEn: string }[] = [
  { key: 'kombucha',         labelEs: 'Cuero de Kombucha',       labelEn: 'Kombucha Leather' },
  { key: 'agar-agar',        labelEs: 'Bioplástico de Agar Agar', labelEn: 'Agar Agar Bioplastic' },
  { key: 'biohilos',         labelEs: 'Biohilos (Alginato)',      labelEn: 'Biohilos (Alginate)' },
  { key: 'biogemas',         labelEs: 'Biogemas',                 labelEn: 'Biogems' },
  { key: 'natural-pigments', labelEs: 'Pigmentos Naturales',      labelEn: 'Natural Pigments' },
  { key: 'pla',              labelEs: 'PLA / Impresión 3D',       labelEn: 'PLA / 3D Printing' },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function resolveUrl(src: string | null | undefined): string | null {
  if (!src) return null;
  if (src.startsWith('http')) return src;
  return `https://${DOMAIN}${src}`;
}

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
      <Text style={[styles.loginTitle, { color: colors.foreground }]}>Material Lab</Text>
      <Text style={[styles.loginSubtitle, { color: colors.mutedForeground }]}>
        Fotos de materiales y galería
      </Text>
      <Text style={[styles.loginHint, { color: colors.mutedForeground }]}>
        Inicia sesión para gestionar las fotos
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
// Card Row
// ---------------------------------------------------------------------------

interface CardRowProps {
  config: (typeof CARD_CONFIG)[number];
  card: MaterialLabCard | undefined;
  isUploading: boolean;
  onUpload: (key: string) => void;
  onDelete: (key: string) => void;
}

function CardRow({ config, card, isUploading, onUpload, onDelete }: CardRowProps) {
  const colors = useColors();
  const imageUrl = resolveUrl(card?.src);

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {/* Thumbnail */}
      <View style={styles.cardMedia}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.cardImage} contentFit="cover" />
        ) : (
          <View style={[styles.cardPlaceholder, { backgroundColor: colors.muted }]}>
            <Feather name="image" size={22} color={colors.mutedForeground} />
          </View>
        )}
      </View>

      {/* Labels */}
      <View style={styles.cardBody}>
        <View style={styles.cardTextBlock}>
          <Text style={[styles.labelEs, { color: colors.foreground }]}>{config.labelEs}</Text>
          <Text style={[styles.labelEn, { color: colors.mutedForeground }]}>{config.labelEn}</Text>
          {imageUrl ? (
            <Text style={[styles.statusText, { color: colors.primary }]}>✓ Foto subida</Text>
          ) : (
            <Text style={[styles.statusText, { color: colors.mutedForeground, fontStyle: 'italic' }]}>
              Sin foto — usa el placeholder
            </Text>
          )}
        </View>

        {/* Actions */}
        <View style={styles.cardActions}>
          {isUploading ? (
            <ActivityIndicator color={colors.primary} size="small" style={styles.actionBtn} />
          ) : (
            <Pressable
              style={({ pressed }) => [
                styles.actionBtn,
                { backgroundColor: colors.primary, opacity: pressed ? 0.7 : 1 },
              ]}
              onPress={() => onUpload(config.key)}
            >
              <Feather name="upload" size={16} color={colors.primaryForeground} />
            </Pressable>
          )}
          {imageUrl && !isUploading && (
            <Pressable
              style={({ pressed }) => [
                styles.actionBtn,
                { backgroundColor: colors.muted, opacity: pressed ? 0.7 : 1, marginTop: 6 },
              ]}
              onPress={() => onDelete(config.key)}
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
// Gallery Grid Item
// ---------------------------------------------------------------------------

interface GalleryItemProps {
  entry: MaterialLabGalleryEntry;
  onDelete: (id: number) => void;
  drag: () => void;
  isActive: boolean;
}

function GalleryItem({ entry, onDelete, drag, isActive }: GalleryItemProps) {
  const colors = useColors();
  const imageUrl = resolveUrl(entry.src);

  return (
    <View style={[
      styles.galleryItem,
      { borderColor: isActive ? colors.primary : colors.border },
      isActive && styles.galleryItemActive,
    ]}>
      <Pressable
        onLongPress={drag}
        delayLongPress={200}
        style={{ flex: 1 }}
      >
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.galleryImage} contentFit="cover" />
        ) : (
          <View style={[styles.galleryPlaceholder, { backgroundColor: colors.muted }]}>
            <Feather name="image" size={20} color={colors.mutedForeground} />
          </View>
        )}
      </Pressable>
      <Pressable
        style={({ pressed }) => [
          styles.galleryDeleteBtn,
          { backgroundColor: 'rgba(0,0,0,0.55)', opacity: pressed ? 0.6 : 1 },
        ]}
        onPress={() => onDelete(entry.id)}
      >
        <Feather name="x" size={12} color="#fff" />
      </Pressable>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Main Screen
// ---------------------------------------------------------------------------

export default function MaterialLabScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [uploadingCardKey, setUploadingCardKey] = useState<string | null>(null);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [localGallery, setLocalGallery] = useState<MaterialLabGalleryEntry[]>([]);

  const { data: cards = [], isLoading: cardsLoading, refetch: refetchCards, isRefetching: isRefetchingCards } =
    useGetMaterialLabCards();

  const { data: gallery = [], isLoading: galleryLoading, refetch: refetchGallery, isRefetching: isRefetchingGallery } =
    useGetMaterialLabGallery();

  const { mutateAsync: requestUploadUrl } = useRequestUploadUrl();
  const { mutateAsync: putCard } = usePutMaterialLabCard();
  const { mutateAsync: deleteCardPhoto } = useDeleteMaterialLabCardPhoto();
  const { mutateAsync: addGalleryPhoto } = useAddMaterialLabGalleryPhoto();
  const { mutateAsync: deleteGalleryPhoto } = useDeleteMaterialLabGalleryPhoto();
  const { mutateAsync: reorderGallery } = useReorderMaterialLabGallery();

  const invalidateCards = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: getGetMaterialLabCardsQueryKey() });
  }, [queryClient]);

  const invalidateGallery = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: getGetMaterialLabGalleryQueryKey() });
  }, [queryClient]);

  // Keep local gallery state in sync with server data (for instant drag feedback)
  useEffect(() => {
    setLocalGallery(gallery as MaterialLabGalleryEntry[]);
  }, [gallery]);

  // Upload helper shared between cards and gallery
  async function pickAndUpload(aspect?: [number, number]) {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permiso denegado', 'Se necesita acceso a la galería para subir fotos.');
      return null;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      allowsEditing: !!aspect,
      aspect,
    });

    if (result.canceled || !result.assets?.[0]) return null;
    return result.assets[0];
  }

  const handleUploadCard = useCallback(async (key: string) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const asset = await pickAndUpload([3, 4]);
    if (!asset) return;

    const fileName = asset.fileName ?? `materiallab-${key}-${Date.now()}.jpg`;
    const contentType = asset.mimeType ?? 'image/jpeg';
    const fileSize = asset.fileSize ?? 1;

    setUploadingCardKey(key);
    try {
      const { uploadURL, objectPath } = await requestUploadUrl({
        data: { name: fileName, size: fileSize, contentType },
      });
      const blob = await (await fetch(asset.uri)).blob();
      const uploadRes = await fetch(uploadURL, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: blob,
      });
      if (!uploadRes.ok) throw new Error(`Upload failed: ${uploadRes.status}`);

      await putCard({ key, data: { src: objectPath } });
      await invalidateCards();
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      console.error('Card upload error', err);
      Alert.alert('Error', 'No se pudo subir la foto. Inténtalo de nuevo.');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setUploadingCardKey(null);
    }
  }, [requestUploadUrl, putCard, invalidateCards]);

  const handleDeleteCard = useCallback(async (key: string) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const config = CARD_CONFIG.find((c) => c.key === key);
    const label = config?.labelEs ?? key;
    Alert.alert(
      'Eliminar foto',
      `¿Eliminar la foto de ${label}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCardPhoto({ key });
              await invalidateCards();
              await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } catch {
              Alert.alert('Error', 'No se pudo eliminar la foto.');
            }
          },
        },
      ],
    );
  }, [deleteCardPhoto, invalidateCards]);

  const handleAddGallery = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const asset = await pickAndUpload();
    if (!asset) return;

    const fileName = asset.fileName ?? `materiallab-gallery-${Date.now()}.jpg`;
    const contentType = asset.mimeType ?? 'image/jpeg';
    const fileSize = asset.fileSize ?? 1;

    setUploadingGallery(true);
    try {
      const { uploadURL, objectPath } = await requestUploadUrl({
        data: { name: fileName, size: fileSize, contentType },
      });
      const blob = await (await fetch(asset.uri)).blob();
      const uploadRes = await fetch(uploadURL, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: blob,
      });
      if (!uploadRes.ok) throw new Error(`Upload failed: ${uploadRes.status}`);

      await addGalleryPhoto({ data: { src: objectPath } });
      await invalidateGallery();
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      console.error('Gallery upload error', err);
      Alert.alert('Error', 'No se pudo subir la foto. Inténtalo de nuevo.');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setUploadingGallery(false);
    }
  }, [requestUploadUrl, addGalleryPhoto, invalidateGallery]);

  const handleDragEnd = useCallback(async ({ data }: { data: MaterialLabGalleryEntry[] }) => {
    setLocalGallery(data);
    try {
      await reorderGallery({
        data: { order: data.map((item, idx) => ({ id: item.id, sortOrder: idx })) },
      });
      await invalidateGallery();
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      // Revert to last server state on failure
      setLocalGallery(gallery as MaterialLabGalleryEntry[]);
      Alert.alert('Error', 'No se pudo guardar el orden. Inténtalo de nuevo.');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  }, [reorderGallery, invalidateGallery, gallery]);

  const handleDeleteGallery = useCallback(async (id: number) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(
      'Eliminar foto',
      '¿Eliminar esta foto de la galería?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteGalleryPhoto({ id });
              await invalidateGallery();
              await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            } catch {
              Alert.alert('Error', 'No se pudo eliminar la foto.');
            }
          },
        },
      ],
    );
  }, [deleteGalleryPhoto, invalidateGallery]);

  if (!user) return <LoginScreen />;

  const isLoading = cardsLoading || galleryLoading;
  const isRefreshing = isRefetchingCards || isRefetchingGallery;

  const handleRefresh = () => {
    refetchCards();
    refetchGallery();
  };

  // Map API cards by key for fast lookup
  const cardsByKey = new Map(cards.map((c) => [c.cardKey, c]));

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.scrollContent,
        { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0), paddingBottom: insets.bottom + 24 },
      ]}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
    >
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Material Lab</Text>
        <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
          Fotos de materiales y galería
        </Text>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <>
          {/* ── Material Cards ── */}
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              Tarjetas de materiales
            </Text>
            <Text style={[styles.sectionHint, { color: colors.mutedForeground }]}>
              Sube una foto para cada material. Si no hay foto, se muestra el placeholder actual.
            </Text>
            {CARD_CONFIG.map((config) => (
              <CardRow
                key={config.key}
                config={config}
                card={cardsByKey.get(config.key)}
                isUploading={uploadingCardKey === config.key}
                onUpload={handleUploadCard}
                onDelete={handleDeleteCard}
              />
            ))}
          </View>

          {/* ── Gallery ── */}
          <View style={styles.section}>
            <View style={styles.sectionTitleRow}>
              <View>
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                  Galería
                </Text>
                <Text style={[styles.sectionHint, { color: colors.mutedForeground }]}>
                  {gallery.length} foto{gallery.length !== 1 ? 's' : ''} subida{gallery.length !== 1 ? 's' : ''}
                </Text>
              </View>
              {uploadingGallery ? (
                <ActivityIndicator color={colors.primary} style={{ marginRight: 4 }} />
              ) : (
                <Pressable
                  style={({ pressed }) => [
                    styles.addGalleryBtn,
                    { backgroundColor: colors.primary, opacity: pressed ? 0.7 : 1 },
                  ]}
                  onPress={handleAddGallery}
                >
                  <Feather name="plus" size={16} color={colors.primaryForeground} />
                  <Text style={[styles.addGalleryBtnText, { color: colors.primaryForeground }]}>
                    Añadir foto
                  </Text>
                </Pressable>
              )}
            </View>

            {localGallery.length === 0 ? (
              <View style={[styles.emptyGallery, { backgroundColor: colors.muted }]}>
                <Feather name="image" size={32} color={colors.mutedForeground} />
                <Text style={[styles.emptyGalleryText, { color: colors.mutedForeground }]}>
                  No hay fotos en la galería todavía.{'\n'}Toca «Añadir foto» para subir una.
                </Text>
              </View>
            ) : (
              <>
                {localGallery.length > 1 && (
                  <Text style={[styles.reorderHint, { color: colors.mutedForeground }]}>
                    Mantén presionada una foto para reordenar
                  </Text>
                )}
                <DraggableFlatList
                  data={localGallery}
                  keyExtractor={(item) => String(item.id)}
                  numColumns={3}
                  scrollEnabled={false}
                  onDragEnd={handleDragEnd}
                  renderItem={({ item, drag, isActive }: RenderItemParams<MaterialLabGalleryEntry>) => (
                    <ScaleDecorator>
                      <GalleryItem
                        entry={item}
                        onDelete={handleDeleteGallery}
                        drag={drag}
                        isActive={isActive}
                      />
                    </ScaleDecorator>
                  )}
                  contentContainerStyle={styles.galleryGrid}
                />
              </>
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },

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

  section: {
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 10,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 2,
  },
  sectionHint: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },

  // Card rows
  card: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  cardMedia: { width: 80, height: 100 },
  cardImage: { width: '100%', height: '100%' },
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
    paddingVertical: 10,
    gap: 10,
  },
  cardTextBlock: { flex: 1, gap: 3 },
  labelEs: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  labelEn: { fontSize: 11, fontFamily: 'Inter_400Regular' },
  statusText: { fontSize: 11, fontFamily: 'Inter_400Regular', marginTop: 4 },
  cardActions: { alignItems: 'center' },
  actionBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Gallery grid
  addGalleryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addGalleryBtnText: { fontSize: 13, fontFamily: 'Inter_600SemiBold' },

  galleryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  reorderHint: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    marginBottom: 4,
    opacity: 0.7,
  },
  galleryItem: {
    width: 100,
    height: 100,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    position: 'relative',
    margin: 4,
  },
  galleryItemActive: {
    opacity: 0.85,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  galleryImage: { width: '100%', height: '100%' },
  galleryPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  galleryDeleteBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyGallery: {
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
    gap: 12,
  },
  emptyGalleryText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    lineHeight: 20,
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
  loginTitle: { fontSize: 22, fontFamily: 'Inter_700Bold' },
  loginSubtitle: { fontSize: 14, fontFamily: 'Inter_400Regular' },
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
  loginButtonText: { fontSize: 15, fontFamily: 'Inter_600SemiBold' },
});
