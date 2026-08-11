import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DraggableFlatList, {
  RenderItemParams,
  ScaleDecorator,
} from 'react-native-draggable-flatlist';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import {
  useGetCollections,
  useCreateCollection,
  usePatchCollection,
  useDeleteCollection,
  useSetCollectionCover,
  useDeleteCollectionCover,
  useAddCollectionImage,
  useDeleteCollectionImage,
  usePatchCollectionSection,
  useReorderCollections,
  getGetCollectionsQueryKey,
  useRequestUploadUrl,
} from '@workspace/api-client-react';
import type { Collection, CollectionSection } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/auth';

const DOMAIN = process.env.EXPO_PUBLIC_DOMAIN ?? '';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function resolveUrl(src: string | null | undefined): string | null {
  if (!src) return null;
  if (src.startsWith('http')) return src;
  return `https://${DOMAIN}${src}`;
}

const SECTION_LABELS: Record<string, { es: string; en: string }> = {
  'concept':        { es: 'Inspiración / Concepto', en: 'Inspiration / Concept' },
  'design-process': { es: 'Bitácora',               en: 'Design Process' },
  'process':        { es: 'Desarrollo',             en: 'Development' },
  'garments':       { es: 'Prendas Finales',        en: 'Final Looks' },
  'editorial':      { es: 'Editorial',              en: 'Editorial' },
};

// ---------------------------------------------------------------------------
// Upload helper (same pattern as material-lab)
// ---------------------------------------------------------------------------

type RequestUploadUrlFn = ReturnType<typeof useRequestUploadUrl>['mutateAsync'];

async function uploadAsset(
  requestUploadUrl: RequestUploadUrlFn,
  asset: ImagePicker.ImagePickerAsset
): Promise<string> {
  const ext  = asset.uri.split('.').pop() ?? 'jpg';
  const type = asset.mimeType ?? `image/${ext}`;
  const resp = await requestUploadUrl({ data: { name: `upload.${ext}`, size: asset.fileSize ?? 0, contentType: type } });
  const blob = await (await fetch(asset.uri)).blob();
  await fetch(resp.uploadURL, { method: 'PUT', body: blob, headers: { 'Content-Type': type } });
  return resp.objectPath;
}

// ---------------------------------------------------------------------------
// Login Screen
// ---------------------------------------------------------------------------

function LoginScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { signIn, isLoading } = useAuth();

  return (
    <View style={[styles.loginContainer, { backgroundColor: colors.background, paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) }]}>
      <View style={[styles.loginIcon, { backgroundColor: colors.muted }]}>
        <Feather name="folder" size={36} color={colors.primary} />
      </View>
      <Text style={[styles.loginTitle, { color: colors.foreground }]}>Colecciones</Text>
      <Text style={[styles.loginSubtitle, { color: colors.mutedForeground }]}>Fashion Collections</Text>
      <Text style={[styles.loginHint, { color: colors.mutedForeground }]}>Inicia sesión para gestionar las colecciones</Text>
      <Pressable
        style={({ pressed }) => [styles.loginButton, { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 }]}
        onPress={async () => { await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); await signIn(); }}
        disabled={isLoading}
      >
        {isLoading
          ? <ActivityIndicator color={colors.primaryForeground} />
          : <>
              <Feather name="log-in" size={18} color={colors.primaryForeground} />
              <Text style={[styles.loginButtonText, { color: colors.primaryForeground }]}>Iniciar sesión</Text>
            </>
        }
      </Pressable>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Section image row
// ---------------------------------------------------------------------------

function SectionRow({
  section,
  collectionId,
  onRefresh,
}: {
  section: CollectionSection;
  collectionId: string;
  onRefresh: () => void;
}) {
  const colors   = useColors();
  const qc       = useQueryClient();
  const { mutateAsync: requestUploadUrl }  = useRequestUploadUrl();
  const { mutateAsync: addImage }          = useAddCollectionImage();
  const { mutateAsync: removeImage }       = useDeleteCollectionImage();
  const { mutateAsync: patchSection }      = usePatchCollectionSection();
  const [uploading, setUploading]          = useState(false);
  const [expanded, setExpanded]            = useState(false);
  const [editingDesc, setEditingDesc]      = useState(false);
  const [descEs, setDescEs]               = useState(section.descEs ?? '');
  const [descEn, setDescEn]               = useState(section.descEn ?? '');

  const label = SECTION_LABELS[section.type];
  const imgCount = section.images.length;

  const handleAddImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permiso denegado', 'Se necesita acceso a la galería.'); return; }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.85,
    });
    if (result.canceled || !result.assets[0]) return;

    setUploading(true);
    try {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const objectPath = await uploadAsset(requestUploadUrl, result.assets[0]);
      await addImage({ id: collectionId, type: section.type, data: { src: objectPath } });
      await qc.invalidateQueries({ queryKey: getGetCollectionsQueryKey() });
      onRefresh();
    } catch (e) {
      Alert.alert('Error', 'No se pudo subir la imagen.');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveImage = (imageId: number) => {
    Alert.alert('Eliminar imagen', '¿Eliminar esta imagen de la sección?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar', style: 'destructive',
        onPress: async () => {
          try {
            await removeImage({ imageId });
            await qc.invalidateQueries({ queryKey: getGetCollectionsQueryKey() });
            onRefresh();
          } catch {
            Alert.alert('Error', 'No se pudo eliminar la imagen.');
          }
        },
      },
    ]);
  };

  const handleSaveDesc = async () => {
    try {
      await patchSection({ id: collectionId, type: section.type, data: { descEs: descEs || null, descEn: descEn || null } });
      await qc.invalidateQueries({ queryKey: getGetCollectionsQueryKey() });
      setEditingDesc(false);
    } catch {
      Alert.alert('Error', 'No se pudo guardar la descripción.');
    }
  };

  return (
    <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Pressable
        style={styles.sectionHeader}
        onPress={() => setExpanded(e => !e)}
      >
        <View style={{ flex: 1 }}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{label?.es ?? section.type}</Text>
          <Text style={[styles.sectionSub, { color: colors.mutedForeground }]}>{label?.en ?? section.type} · {imgCount} imagen{imgCount !== 1 ? 'es' : ''}</Text>
        </View>
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
      </Pressable>

      {expanded && (
        <View style={styles.sectionBody}>
          {/* Description editing */}
          {editingDesc ? (
            <View style={{ gap: 8, marginBottom: 12 }}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Descripción (ES)</Text>
              <TextInput
                style={[styles.textArea, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]}
                multiline
                value={descEs}
                onChangeText={setDescEs}
                placeholder="Descripción en español..."
                placeholderTextColor={colors.mutedForeground}
              />
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Description (EN)</Text>
              <TextInput
                style={[styles.textArea, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]}
                multiline
                value={descEn}
                onChangeText={setDescEn}
                placeholder="Description in English..."
                placeholderTextColor={colors.mutedForeground}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  style={({ pressed }) => [styles.smallBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.7 : 1 }]}
                  onPress={handleSaveDesc}
                >
                  <Text style={[styles.smallBtnText, { color: colors.primaryForeground }]}>Guardar</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [styles.smallBtn, { backgroundColor: colors.muted, opacity: pressed ? 0.7 : 1 }]}
                  onPress={() => setEditingDesc(false)}
                >
                  <Text style={[styles.smallBtnText, { color: colors.foreground }]}>Cancelar</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              style={({ pressed }) => [styles.descRow, { opacity: pressed ? 0.6 : 1 }]}
              onPress={() => setEditingDesc(true)}
            >
              <Feather name="edit-2" size={12} color={colors.mutedForeground} />
              <Text style={[styles.descText, { color: colors.mutedForeground }]} numberOfLines={2}>
                {section.descEs ?? section.descEn ?? 'Añadir descripción...'}
              </Text>
            </Pressable>
          )}

          {/* Image grid */}
          {section.images.length > 0 && (
            <View style={styles.imageGrid}>
              {section.images.map(img => (
                <View key={img.id} style={styles.imageThumb}>
                  <Image
                    source={{ uri: resolveUrl(img.src) ?? '' }}
                    style={styles.thumb}
                    contentFit="cover"
                  />
                  <Pressable
                    style={styles.removeBtn}
                    onPress={() => handleRemoveImage(img.id)}
                  >
                    <Feather name="x" size={10} color="#FFF" />
                  </Pressable>
                </View>
              ))}
            </View>
          )}

          {/* Add image button */}
          <Pressable
            style={({ pressed }) => [styles.addImageBtn, { borderColor: colors.border, opacity: pressed ? 0.6 : 1 }]}
            onPress={handleAddImage}
            disabled={uploading}
          >
            {uploading
              ? <ActivityIndicator size="small" color={colors.primary} />
              : <>
                  <Feather name="plus" size={16} color={colors.primary} />
                  <Text style={[styles.addImageText, { color: colors.primary }]}>Añadir imagen</Text>
                </>
            }
          </Pressable>
        </View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Collection card (expanded detail view)
// ---------------------------------------------------------------------------

function CollectionCard({
  collection,
  onRefresh,
  drag,
  isActive,
}: {
  collection: Collection;
  onRefresh: () => void;
  drag?: () => void;
  isActive?: boolean;
}) {
  const colors  = useColors();
  const qc      = useQueryClient();
  const [expanded, setExpanded]    = useState(false);
  const [editingMeta, setEditingMeta] = useState(false);
  const [nameEs, setNameEs]        = useState(collection.nameEs);
  const [nameEn, setNameEn]        = useState(collection.nameEn);
  const [year, setYear]            = useState(collection.year ?? '');
  const [descEs, setDescEs]        = useState(collection.descEs ?? '');
  const [descEn, setDescEn]        = useState(collection.descEn ?? '');
  const [editorialId, setEditorialId] = useState(collection.editorialId ?? '');
  const [uploading, setUploading]  = useState(false);

  const { mutateAsync: requestUploadUrl } = useRequestUploadUrl();
  const { mutateAsync: patchColl }        = usePatchCollection();
  const { mutateAsync: deleteColl }       = useDeleteCollection();
  const { mutateAsync: setCover }         = useSetCollectionCover();
  const { mutateAsync: removeCover }      = useDeleteCollectionCover();

  const handleSaveMeta = async () => {
    try {
      await patchColl({
        id: collection.id,
        data: {
          nameEs, nameEn,
          year: year || null,
          descEs: descEs || null,
          descEn: descEn || null,
          editorialId: editorialId || null,
        },
      });
      await qc.invalidateQueries({ queryKey: getGetCollectionsQueryKey() });
      setEditingMeta(false);
      onRefresh();
    } catch {
      Alert.alert('Error', 'No se pudo guardar.');
    }
  };

  const handleDelete = () => {
    Alert.alert('Eliminar colección', `¿Eliminar "${collection.nameEs}"? Esta acción no se puede deshacer.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar', style: 'destructive',
        onPress: async () => {
          try {
            await deleteColl({ id: collection.id });
            await qc.invalidateQueries({ queryKey: getGetCollectionsQueryKey() });
            onRefresh();
          } catch {
            Alert.alert('Error', 'No se pudo eliminar la colección.');
          }
        },
      },
    ]);
  };

  const handleUploadCover = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permiso denegado', 'Se necesita acceso a la galería.'); return; }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [2, 3],
      quality: 0.85,
    });
    if (result.canceled || !result.assets[0]) return;

    setUploading(true);
    try {
      const objectPath = await uploadAsset(requestUploadUrl, result.assets[0]);
      await setCover({ id: collection.id, data: { src: objectPath } });
      await qc.invalidateQueries({ queryKey: getGetCollectionsQueryKey() });
      onRefresh();
    } catch {
      Alert.alert('Error', 'No se pudo subir la portada.');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveCover = () => {
    Alert.alert('Quitar portada', '¿Quitar la portada de esta colección?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Quitar', style: 'destructive',
        onPress: async () => {
          try {
            await removeCover({ id: collection.id });
            await qc.invalidateQueries({ queryKey: getGetCollectionsQueryKey() });
            onRefresh();
          } catch {
            Alert.alert('Error', 'No se pudo quitar la portada.');
          }
        },
      },
    ]);
  };

  const coverUrl = resolveUrl(collection.cover);

  return (
    <View style={[styles.collCard, { backgroundColor: colors.card, borderColor: colors.border, opacity: isActive ? 0.8 : 1 }]}>
      {/* Header row */}
      <Pressable style={styles.collHeader} onPress={() => setExpanded(e => !e)}>
        {/* Drag handle — long-press to reorder */}
        {drag && (
          <Pressable onLongPress={drag} delayLongPress={150} hitSlop={8} style={{ paddingRight: 4 }}>
            <Feather name="menu" size={16} color={colors.mutedForeground} />
          </Pressable>
        )}
        {coverUrl
          ? <Image source={{ uri: coverUrl }} style={styles.coverThumb} contentFit="cover" />
          : <View style={[styles.coverThumb, styles.coverPlaceholder, { backgroundColor: colors.muted }]}>
              <Feather name="image" size={18} color={colors.mutedForeground} />
            </View>
        }
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.collName, { color: colors.foreground }]}>{collection.nameEs}</Text>
          <Text style={[styles.collNameEn, { color: colors.mutedForeground }]}>{collection.nameEn}</Text>
          {collection.year && <Text style={[styles.collYear, { color: colors.mutedForeground }]}>{collection.year}</Text>}
        </View>
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
      </Pressable>

      {expanded && (
        <View style={styles.collBody}>
          {/* Cover actions */}
          <View style={styles.coverActions}>
            <Pressable
              style={({ pressed }) => [styles.smallBtn, { backgroundColor: colors.primary, opacity: pressed || uploading ? 0.7 : 1 }]}
              onPress={handleUploadCover}
              disabled={uploading}
            >
              {uploading
                ? <ActivityIndicator size="small" color={colors.primaryForeground} />
                : <Text style={[styles.smallBtnText, { color: colors.primaryForeground }]}>
                    {coverUrl ? 'Cambiar portada' : 'Subir portada'}
                  </Text>
              }
            </Pressable>
            {coverUrl && (
              <Pressable
                style={({ pressed }) => [styles.smallBtn, { backgroundColor: colors.muted, opacity: pressed ? 0.7 : 1 }]}
                onPress={handleRemoveCover}
              >
                <Text style={[styles.smallBtnText, { color: colors.foreground }]}>Quitar portada</Text>
              </Pressable>
            )}
          </View>

          {/* Meta editing */}
          {editingMeta ? (
            <View style={{ gap: 10, marginBottom: 12 }}>
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Nombre (ES)</Text>
              <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]} value={nameEs} onChangeText={setNameEs} />
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Name (EN)</Text>
              <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]} value={nameEn} onChangeText={setNameEn} />
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Año / Year</Text>
              <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]} value={year} onChangeText={setYear} placeholder="2024" placeholderTextColor={colors.mutedForeground} />
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Editorial ID (opcional)</Text>
              <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]} value={editorialId} onChangeText={setEditorialId} placeholder="slug-del-editorial" placeholderTextColor={colors.mutedForeground} />
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Descripción (ES)</Text>
              <TextInput style={[styles.textArea, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]} multiline value={descEs} onChangeText={setDescEs} placeholder="Descripción en español..." placeholderTextColor={colors.mutedForeground} />
              <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Description (EN)</Text>
              <TextInput style={[styles.textArea, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]} multiline value={descEn} onChangeText={setDescEn} placeholder="Description in English..." placeholderTextColor={colors.mutedForeground} />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable style={({ pressed }) => [styles.smallBtn, { backgroundColor: colors.primary, opacity: pressed ? 0.7 : 1 }]} onPress={handleSaveMeta}>
                  <Text style={[styles.smallBtnText, { color: colors.primaryForeground }]}>Guardar</Text>
                </Pressable>
                <Pressable style={({ pressed }) => [styles.smallBtn, { backgroundColor: colors.muted, opacity: pressed ? 0.7 : 1 }]} onPress={() => setEditingMeta(false)}>
                  <Text style={[styles.smallBtnText, { color: colors.foreground }]}>Cancelar</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              style={({ pressed }) => [styles.editMetaRow, { borderColor: colors.border, opacity: pressed ? 0.6 : 1 }]}
              onPress={() => setEditingMeta(true)}
            >
              <Feather name="edit-2" size={14} color={colors.primary} />
              <Text style={[styles.editMetaText, { color: colors.primary }]}>Editar nombre, año y descripción</Text>
            </Pressable>
          )}

          {/* Sections */}
          {collection.sections.map(sec => (
            <SectionRow
              key={sec.id}
              section={sec}
              collectionId={collection.id}
              onRefresh={onRefresh}
            />
          ))}

          {/* Delete collection */}
          <Pressable
            style={({ pressed }) => [styles.deleteBtn, { opacity: pressed ? 0.6 : 1 }]}
            onPress={handleDelete}
          >
            <Feather name="trash-2" size={14} color="#CC0000" />
            <Text style={styles.deleteText}>Eliminar colección</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// New Collection Form
// ---------------------------------------------------------------------------

function NewCollectionForm({ onDone }: { onDone: () => void }) {
  const colors = useColors();
  const qc     = useQueryClient();
  const { mutateAsync: createColl } = useCreateCollection();
  const [id, setId]         = useState('');
  const [nameEs, setNameEs] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [year, setYear]     = useState('');
  const [saving, setSaving] = useState(false);

  const handleCreate = async () => {
    if (!id.trim() || !nameEs.trim() || !nameEn.trim()) {
      Alert.alert('Campos requeridos', 'Completa ID, nombre ES y nombre EN.');
      return;
    }
    if (!/^[a-z0-9-]+$/.test(id.trim())) {
      Alert.alert('ID inválido', 'El ID solo puede contener letras minúsculas, números y guiones.');
      return;
    }
    setSaving(true);
    try {
      await createColl({ data: { id: id.trim(), nameEs: nameEs.trim(), nameEn: nameEn.trim(), year: year.trim() || undefined } });
      await qc.invalidateQueries({ queryKey: getGetCollectionsQueryKey() });
      onDone();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      Alert.alert('Error', msg.includes('409') ? 'Ya existe una colección con ese ID.' : 'No se pudo crear la colección.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.newForm, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.newFormTitle, { color: colors.foreground }]}>Nueva colección</Text>
      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>ID (slug, solo letras, números y guiones)</Text>
      <TextInput
        style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]}
        value={id} onChangeText={t => setId(t.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
        placeholder="mi-coleccion" placeholderTextColor={colors.mutedForeground}
        autoCapitalize="none"
      />
      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Nombre (ES)</Text>
      <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]} value={nameEs} onChangeText={setNameEs} placeholder="Colección..." placeholderTextColor={colors.mutedForeground} />
      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Name (EN)</Text>
      <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]} value={nameEn} onChangeText={setNameEn} placeholder="Collection..." placeholderTextColor={colors.mutedForeground} />
      <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Año / Year</Text>
      <TextInput style={[styles.input, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]} value={year} onChangeText={setYear} placeholder="2024" placeholderTextColor={colors.mutedForeground} keyboardType="numeric" />
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
        <Pressable
          style={({ pressed }) => [styles.smallBtn, { backgroundColor: colors.primary, opacity: pressed || saving ? 0.7 : 1 }]}
          onPress={handleCreate}
          disabled={saving}
        >
          {saving
            ? <ActivityIndicator size="small" color={colors.primaryForeground} />
            : <Text style={[styles.smallBtnText, { color: colors.primaryForeground }]}>Crear</Text>
          }
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.smallBtn, { backgroundColor: colors.muted, opacity: pressed ? 0.7 : 1 }]}
          onPress={onDone}
        >
          <Text style={[styles.smallBtnText, { color: colors.foreground }]}>Cancelar</Text>
        </Pressable>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Main screen
// ---------------------------------------------------------------------------

function CollectionsScreen() {
  const colors  = useColors();
  const insets  = useSafeAreaInsets();
  const [showNew, setShowNew]           = useState(false);
  const [localCollections, setLocal]    = useState<Collection[]>([]);

  const { data: collections = [], isLoading, refetch } = useGetCollections();
  const { mutateAsync: reorder } = useReorderCollections();

  // Keep local list in sync whenever the server data changes
  React.useEffect(() => {
    setLocal(collections as Collection[]);
  }, [collections]);

  const handleRefresh = useCallback(() => { refetch(); }, [refetch]);

  const handleDragEnd = useCallback(async ({ data }: { data: Collection[] }) => {
    setLocal(data);
    try {
      await reorder({ data: { order: data.map((c, i) => ({ id: c.id, sortOrder: i })) } });
    } catch {
      // Revert to server data on failure
      setLocal(collections as Collection[]);
    }
  }, [reorder, collections]);

  const renderItem = useCallback(({ item, drag, isActive }: RenderItemParams<Collection>) => (
    <ScaleDecorator>
      <CollectionCard collection={item} onRefresh={handleRefresh} drag={drag} isActive={isActive} />
    </ScaleDecorator>
  ), [handleRefresh]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 16), borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Colecciones</Text>
        <Pressable
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setShowNew(s => !s); }}
          style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
        >
          <Feather name={showNew ? 'x' : 'plus'} size={22} color={colors.primary} />
        </Pressable>
      </View>

      {/* Loading / empty states shown above the list */}
      {isLoading && (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      )}

      {!isLoading && localCollections.length === 0 && !showNew && (
        <View style={styles.centered}>
          <Feather name="folder" size={40} color={colors.mutedForeground} />
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No hay colecciones aún.</Text>
        </View>
      )}

      <DraggableFlatList
        data={localCollections}
        keyExtractor={(item) => item.id}
        onDragEnd={handleDragEnd}
        renderItem={renderItem}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={handleRefresh} />}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: insets.bottom + 32 }}
        ListHeaderComponent={showNew ? (
          <NewCollectionForm onDone={() => { setShowNew(false); handleRefresh(); }} />
        ) : null}
        ListFooterComponent={
          localCollections.length > 1 ? (
            <Text style={[styles.reorderHint, { color: colors.mutedForeground }]}>
              Mantén presionada una colección para reordenar
            </Text>
          ) : null
        }
      />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Default export
// ---------------------------------------------------------------------------

export default function CollectionsPage() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <CollectionsScreen /> : <LoginScreen />;
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  // Login
  loginContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 12 },
  loginIcon: { width: 80, height: 80, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  loginTitle: { fontSize: 22, fontFamily: 'Inter_700Bold' },
  loginSubtitle: { fontSize: 14, fontFamily: 'Inter_400Regular' },
  loginHint: { fontSize: 13, fontFamily: 'Inter_400Regular', textAlign: 'center', marginTop: 4, marginBottom: 8 },
  loginButton: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10, marginTop: 8 },
  loginButtonText: { fontSize: 15, fontFamily: 'Inter_600SemiBold' },

  // Header
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1 },
  headerTitle: { fontSize: 18, fontFamily: 'Inter_700Bold' },

  // Collection card
  collCard: { borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
  collHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  collName: { fontSize: 15, fontFamily: 'Inter_600SemiBold' },
  collNameEn: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  collYear: { fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 2 },
  collBody: { paddingHorizontal: 12, paddingBottom: 12, gap: 10 },
  coverThumb: { width: 48, height: 72, borderRadius: 6 },
  coverPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  coverActions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },

  // Section card
  sectionCard: { borderRadius: 10, borderWidth: 1, overflow: 'hidden' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', padding: 10 },
  sectionTitle: { fontSize: 13, fontFamily: 'Inter_600SemiBold' },
  sectionSub: { fontSize: 11, fontFamily: 'Inter_400Regular', marginTop: 2 },
  sectionBody: { paddingHorizontal: 10, paddingBottom: 10, gap: 8 },
  imageGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  imageThumb: { position: 'relative', width: 64, height: 64, borderRadius: 6, overflow: 'hidden' },
  thumb: { width: '100%', height: '100%' },
  removeBtn: { position: 'absolute', top: 2, right: 2, width: 18, height: 18, borderRadius: 9, backgroundColor: 'rgba(0,0,0,0.65)', alignItems: 'center', justifyContent: 'center' },
  addImageBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderStyle: 'dashed', borderRadius: 8, paddingVertical: 10 },
  addImageText: { fontSize: 13, fontFamily: 'Inter_500Medium' },
  descRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  descText: { fontSize: 12, fontFamily: 'Inter_400Regular', flex: 1 },

  // Meta / forms
  editMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 8, borderWidth: 1 },
  editMetaText: { fontSize: 13, fontFamily: 'Inter_500Medium' },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  deleteText: { fontSize: 13, fontFamily: 'Inter_400Regular', color: '#CC0000' },

  // New form
  newForm: { borderRadius: 12, borderWidth: 1, padding: 14, gap: 8 },
  newFormTitle: { fontSize: 16, fontFamily: 'Inter_700Bold', marginBottom: 4 },
  fieldLabel: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14, fontFamily: 'Inter_400Regular' },
  textArea: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13, fontFamily: 'Inter_400Regular', minHeight: 80, textAlignVertical: 'top' },
  smallBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  smallBtnText: { fontSize: 13, fontFamily: 'Inter_600SemiBold' },

  // Misc
  centered: { paddingVertical: 40, alignItems: 'center', gap: 12 },
  emptyText: { fontSize: 15, fontFamily: 'Inter_400Regular' },
  reorderHint: { fontSize: 13, fontFamily: 'Inter_400Regular', textAlign: 'center', paddingVertical: 8 },
});
