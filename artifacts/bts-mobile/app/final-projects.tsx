import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as DocumentPicker from 'expo-document-picker';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import {
  useGetFinalProjects,
  useGetFinalProjectPages,
  useUploadFinalProjectPdf,
  useDeleteFinalProject,
  useRequestUploadUrl,
  getGetFinalProjectsQueryKey,
  getGetFinalProjectPagesQueryKey,
  type FinalProjectSummary,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/auth';

const DOMAIN = process.env.EXPO_PUBLIC_DOMAIN ?? '';

// ---------------------------------------------------------------------------
// Predefined project options
// ---------------------------------------------------------------------------

const PRESET_SLUGS: { slug: string; label: string }[] = [
  { slug: 'silueta', label: 'Body Silhouette' },
  { slug: 'visagismo', label: 'Visagism' },
  { slug: 'cata', label: 'Final Work Of The Career' },
];

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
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
        <Feather name="book-open" size={36} color={colors.primary} />
      </View>
      <Text style={[styles.loginTitle, { color: colors.foreground }]}>
        Proyectos Finales
      </Text>
      <Text style={[styles.loginSubtitle, { color: colors.mutedForeground }]}>
        Final Projects
      </Text>
      <Text style={[styles.loginHint, { color: colors.mutedForeground }]}>
        Inicia sesión para gestionar los proyectos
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
// Project Card
// ---------------------------------------------------------------------------

interface ProjectCardProps {
  project: FinalProjectSummary;
  isDeleting: boolean;
  isUploading: boolean;
  onUpload: (slug: string) => void;
  onDelete: (slug: string) => void;
  onPreviewPages: (slug: string) => void;
}

function ProjectCard({
  project,
  isDeleting,
  isUploading,
  onUpload,
  onDelete,
  onPreviewPages,
}: ProjectCardProps) {
  const colors = useColors();
  const presetLabel = PRESET_SLUGS.find((p) => p.slug === project.slug)?.label;
  const displayName = presetLabel ?? project.slug;
  const coverUri = project.coverSrc
    ? project.coverSrc.startsWith('http')
      ? project.coverSrc
      : `https://${DOMAIN}${project.coverSrc}`
    : null;

  const busy = isUploading || isDeleting;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {/* Cover */}
      <Pressable onPress={() => onPreviewPages(project.slug)} style={styles.coverWrap}>
        {coverUri ? (
          <Image
            source={{ uri: coverUri }}
            style={styles.cover}
            contentFit="cover"
          />
        ) : (
          <View style={[styles.coverPlaceholder, { backgroundColor: colors.muted }]}>
            <Feather name="file-text" size={28} color={colors.mutedForeground} />
          </View>
        )}
        <View style={[styles.coverBadge, { backgroundColor: colors.primary }]}>
          <Text style={[styles.coverBadgeText, { color: colors.primaryForeground }]}>
            {project.pageCount} {project.pageCount === 1 ? 'p.' : 'págs.'}
          </Text>
        </View>
      </Pressable>

      {/* Info */}
      <View style={styles.cardBody}>
        <Text style={[styles.cardTitle, { color: colors.foreground }]} numberOfLines={2}>
          {displayName}
        </Text>
        <Text style={[styles.cardSlug, { color: colors.mutedForeground }]}>
          {project.slug}
        </Text>

        {/* Actions */}
        <View style={styles.cardActions}>
          {busy ? (
            <ActivityIndicator color={colors.primary} size="small" />
          ) : (
            <>
              <Pressable
                style={({ pressed }) => [
                  styles.actionBtn,
                  { backgroundColor: colors.primary, opacity: pressed ? 0.7 : 1 },
                ]}
                onPress={() => onUpload(project.slug)}
              >
                <Feather name="upload" size={14} color={colors.primaryForeground} />
                <Text style={[styles.actionBtnText, { color: colors.primaryForeground }]}>
                  Reemplazar PDF
                </Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.actionBtnOutline,
                  { borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
                ]}
                onPress={() => onDelete(project.slug)}
              >
                <Feather name="trash-2" size={14} color={colors.mutedForeground} />
              </Pressable>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Page Preview Modal
// ---------------------------------------------------------------------------

interface PagesPreviewProps {
  slug: string;
  onClose: () => void;
}

function PagesPreviewModal({ slug, onClose }: PagesPreviewProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { data: pages = [] } = useGetFinalProjectPages({ projectSlug: slug });
  const presetLabel = PRESET_SLUGS.find((p) => p.slug === slug)?.label;
  const displayName = presetLabel ?? slug;

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={[styles.previewModal, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        {/* Header */}
        <View style={[styles.previewHeader, { borderBottomColor: colors.border }]}>
          <Pressable onPress={onClose} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>
            <Feather name="x" size={22} color={colors.foreground} />
          </Pressable>
          <Text style={[styles.previewTitle, { color: colors.foreground }]} numberOfLines={1}>
            {displayName}
          </Text>
          <Text style={[styles.previewCount, { color: colors.mutedForeground }]}>
            {pages.length} páginas
          </Text>
        </View>

        {/* Pages */}
        <ScrollView
          contentContainerStyle={[
            styles.previewContent,
            { paddingBottom: insets.bottom + 24 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {pages.map((page) => {
            const uri = page.src.startsWith('http')
              ? page.src
              : `https://${DOMAIN}${page.src}`;
            return (
              <View key={page.id} style={styles.previewPageWrap}>
                <Image
                  source={{ uri }}
                  style={styles.previewPage}
                  contentFit="contain"
                />
                <Text style={[styles.previewPageLabel, { color: colors.mutedForeground }]}>
                  Página {page.pageIndex + 1}
                </Text>
              </View>
            );
          })}
          {pages.length === 0 && (
            <View style={styles.previewEmpty}>
              <ActivityIndicator color={colors.primary} />
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Upload New Project Sheet
// ---------------------------------------------------------------------------

interface NewProjectSheetProps {
  visible: boolean;
  onClose: () => void;
  onUpload: (slug: string) => void;
  existingSlugs: string[];
}

function NewProjectSheet({ visible, onClose, onUpload, existingSlugs }: NewProjectSheetProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [customName, setCustomName] = useState('');
  const [mode, setMode] = useState<'preset' | 'custom'>('preset');

  const handlePreset = (slug: string) => {
    onClose();
    onUpload(slug);
  };

  const handleCustom = () => {
    const slug = slugify(customName);
    if (!slug) {
      Alert.alert('Nombre inválido', 'El nombre debe tener al menos una letra o número.');
      return;
    }
    onClose();
    setCustomName('');
    onUpload(slug);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.sheetOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.card, paddingBottom: insets.bottom + 20 },
          ]}
        >
          <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
          <Text style={[styles.sheetTitle, { color: colors.foreground }]}>
            Nuevo Proyecto
          </Text>
          <Text style={[styles.sheetSubtitle, { color: colors.mutedForeground }]}>
            Elige el proyecto al que subir el PDF
          </Text>

          {/* Tab */}
          <View style={[styles.tabRow, { backgroundColor: colors.muted }]}>
            <Pressable
              style={[styles.tab, mode === 'preset' && { backgroundColor: colors.background }]}
              onPress={() => setMode('preset')}
            >
              <Text style={[styles.tabText, { color: mode === 'preset' ? colors.foreground : colors.mutedForeground }]}>
                Predefinido
              </Text>
            </Pressable>
            <Pressable
              style={[styles.tab, mode === 'custom' && { backgroundColor: colors.background }]}
              onPress={() => setMode('custom')}
            >
              <Text style={[styles.tabText, { color: mode === 'custom' ? colors.foreground : colors.mutedForeground }]}>
                Personalizado
              </Text>
            </Pressable>
          </View>

          {mode === 'preset' ? (
            <View style={styles.presetList}>
              {PRESET_SLUGS.map(({ slug, label }) => (
                <Pressable
                  key={slug}
                  style={({ pressed }) => [
                    styles.presetRow,
                    { borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
                  ]}
                  onPress={() => handlePreset(slug)}
                >
                  <View>
                    <Text style={[styles.presetLabel, { color: colors.foreground }]}>{label}</Text>
                    <Text style={[styles.presetSlug, { color: colors.mutedForeground }]}>{slug}</Text>
                  </View>
                  <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
                </Pressable>
              ))}
            </View>
          ) : (
            <View style={styles.customSection}>
              <Text style={[styles.customLabel, { color: colors.mutedForeground }]}>
                Nombre del proyecto
              </Text>
              <TextInput
                style={[
                  styles.customInput,
                  { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background },
                ]}
                value={customName}
                onChangeText={setCustomName}
                placeholder="ej: Colorimetría"
                placeholderTextColor={colors.mutedForeground}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {customName.length > 0 && (
                <Text style={[styles.slugPreview, { color: colors.mutedForeground }]}>
                  Slug: <Text style={{ fontFamily: 'Inter_600SemiBold' }}>{slugify(customName)}</Text>
                </Text>
              )}
              <Pressable
                style={({ pressed }) => [
                  styles.customBtn,
                  { backgroundColor: colors.primary, opacity: pressed ? 0.7 : 1 },
                ]}
                onPress={handleCustom}
              >
                <Feather name="upload" size={16} color={colors.primaryForeground} />
                <Text style={[styles.customBtnText, { color: colors.primaryForeground }]}>
                  Subir PDF
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Main Screen
// ---------------------------------------------------------------------------

function ProjectsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const [uploadingSlug, setUploadingSlug] = useState<string | null>(null);
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);
  const [previewSlug, setPreviewSlug] = useState<string | null>(null);
  const [showNewSheet, setShowNewSheet] = useState(false);

  const { data: projects = [], isLoading, refetch } = useGetFinalProjects();
  const { mutateAsync: requestUploadUrl } = useRequestUploadUrl();
  const { mutateAsync: uploadPdf } = useUploadFinalProjectPdf();
  const { mutateAsync: deleteProject } = useDeleteFinalProject();

  const existingSlugs = projects.map((p) => p.slug);

  const invalidate = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: getGetFinalProjectsQueryKey() });
    await queryClient.invalidateQueries({ queryKey: getGetFinalProjectPagesQueryKey() });
  }, [queryClient]);

  const handleUpload = useCallback(
    async (slug: string) => {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) return;

      const asset = result.assets[0];
      const uri = asset.uri;
      const fileName = asset.name ?? `${slug}-${Date.now()}.pdf`;
      const fileSize = asset.size ?? 1;
      const contentType = 'application/pdf';

      setUploadingSlug(slug);
      try {
        // Step 1: Request presigned upload URL
        const { uploadURL, objectPath } = await requestUploadUrl({
          data: { name: fileName, size: fileSize, contentType },
        });

        // Step 2: Upload PDF directly to object storage
        const blob = await (await fetch(uri)).blob();
        const uploadRes = await fetch(uploadURL, {
          method: 'PUT',
          headers: { 'Content-Type': contentType },
          body: blob,
        });
        if (!uploadRes.ok) throw new Error(`Upload failed: ${uploadRes.status}`);

        // Step 3: Convert + save pages server-side
        await uploadPdf({ slug, data: { objectPath } });

        await invalidate();
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Alert.alert('¡Listo!', `Proyecto "${slug}" actualizado correctamente.`);
      } catch (err) {
        console.error('Final project upload error', err);
        Alert.alert('Error', 'No se pudo procesar el PDF. Inténtalo de nuevo.');
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } finally {
        setUploadingSlug(null);
      }
    },
    [requestUploadUrl, uploadPdf, invalidate],
  );

  const handleDelete = useCallback(
    (slug: string) => {
      Alert.alert(
        'Eliminar proyecto',
        `¿Eliminar todas las páginas de "${slug}"?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Eliminar',
            style: 'destructive',
            onPress: async () => {
              setDeletingSlug(slug);
              try {
                await deleteProject({ slug });
                await invalidate();
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              } catch {
                Alert.alert('Error', 'No se pudo eliminar el proyecto.');
              } finally {
                setDeletingSlug(null);
              }
            },
          },
        ],
      );
    },
    [deleteProject, invalidate],
  );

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
        <View>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>
            Proyectos Finales
          </Text>
          <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
            Sube un PDF para cada proyecto de consultoría
          </Text>
        </View>
        <Pressable
          style={({ pressed }) => [
            styles.addBtn,
            { backgroundColor: colors.primary, opacity: pressed ? 0.7 : 1 },
          ]}
          onPress={() => setShowNewSheet(true)}
        >
          <Feather name="plus" size={18} color={colors.primaryForeground} />
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: insets.bottom + 24 },
          ]}
          showsVerticalScrollIndicator={false}
          onScrollEndDrag={() => refetch()}
        >
          {projects.length === 0 && (
            <View style={styles.emptyState}>
              <Feather name="book-open" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
                Sin proyectos
              </Text>
              <Text style={[styles.emptyHint, { color: colors.mutedForeground }]}>
                Toca + para subir el primer PDF
              </Text>
            </View>
          )}
          {projects.map((project) => (
            <ProjectCard
              key={project.slug}
              project={project}
              isUploading={uploadingSlug === project.slug}
              isDeleting={deletingSlug === project.slug}
              onUpload={handleUpload}
              onDelete={handleDelete}
              onPreviewPages={setPreviewSlug}
            />
          ))}
        </ScrollView>
      )}

      {/* New project sheet */}
      <NewProjectSheet
        visible={showNewSheet}
        onClose={() => setShowNewSheet(false)}
        onUpload={handleUpload}
        existingSlugs={existingSlugs}
      />

      {/* Pages preview modal */}
      {previewSlug && (
        <PagesPreviewModal
          slug={previewSlug}
          onClose={() => setPreviewSlug(null)}
        />
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Root export — picks screen based on auth state
// ---------------------------------------------------------------------------

export default function FinalProjectsScreen() {
  const { isAuthenticated, isLoading } = useAuth();
  const colors = useColors();

  if (isLoading) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background, flex: 1 }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return isAuthenticated ? <ProjectsScreen /> : <LoginScreen />;
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  content: {
    padding: 16,
    gap: 14,
  },

  // Project card
  card: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  coverWrap: {
    width: 100,
    aspectRatio: 0.75,
    position: 'relative',
  },
  cover: {
    width: '100%',
    height: '100%',
  },
  coverPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverBadge: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  coverBadgeText: {
    fontSize: 10,
    fontFamily: 'Inter_600SemiBold',
  },
  cardBody: {
    flex: 1,
    padding: 14,
    gap: 4,
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  cardSlug: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    marginBottom: 8,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    marginTop: 'auto',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  actionBtnText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  actionBtnOutline: {
    width: 34,
    height: 34,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingTop: 60,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: 'Inter_600SemiBold',
  },
  emptyHint: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
  },

  // Pages preview modal
  previewModal: {
    flex: 1,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  previewTitle: {
    flex: 1,
    fontSize: 17,
    fontFamily: 'Inter_600SemiBold',
  },
  previewCount: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
  },
  previewContent: {
    padding: 16,
    gap: 16,
    alignItems: 'center',
  },
  previewPageWrap: {
    width: '100%',
    alignItems: 'center',
    gap: 6,
  },
  previewPage: {
    width: '100%',
    aspectRatio: 0.75,
    borderRadius: 4,
    backgroundColor: '#fff',
  },
  previewPageLabel: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  previewEmpty: {
    paddingTop: 60,
  },

  // New project sheet
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 12,
    paddingHorizontal: 20,
    gap: 14,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    marginBottom: 4,
  },
  sheetTitle: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
  },
  sheetSubtitle: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    marginTop: -8,
  },

  // Tab selector
  tabRow: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 3,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  tabText: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },

  // Preset list
  presetList: {
    gap: 8,
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  presetLabel: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  presetSlug: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    marginTop: 2,
  },

  // Custom input
  customSection: {
    gap: 10,
  },
  customLabel: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  customInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
  },
  slugPreview: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  customBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 4,
  },
  customBtnText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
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
