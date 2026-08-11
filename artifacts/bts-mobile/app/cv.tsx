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
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as DocumentPicker from 'expo-document-picker';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import {
  useGetCvPages,
  useConvertCvPdf,
  useCommitCvPages,
  useDeleteCvPagesByLang,
  useDiscardCvPreview,
  useRequestUploadUrl,
  getGetCvPagesQueryKey,
  type CvPage,
  type ConvertCvPdfPagePreview,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/auth';

const DOMAIN = process.env.EXPO_PUBLIC_DOMAIN ?? '';

const LANG_LABELS: Record<string, { title: string; subtitle: string }> = {
  es: { title: 'Español', subtitle: 'CV versión español' },
  en: { title: 'English', subtitle: 'CV English version' },
};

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
        <Feather name="file-text" size={36} color={colors.primary} />
      </View>
      <Text style={[styles.loginTitle, { color: colors.foreground }]}>CV</Text>
      <Text style={[styles.loginSubtitle, { color: colors.mutedForeground }]}>
        Curriculum Vitae
      </Text>
      <Text style={[styles.loginHint, { color: colors.mutedForeground }]}>
        Inicia sesión para reemplazar el CV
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
            <Text
              style={[styles.loginButtonText, { color: colors.primaryForeground }]}
            >
              Iniciar sesión
            </Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Lang Section
// ---------------------------------------------------------------------------

interface LangSectionProps {
  lang: 'es' | 'en';
  pages: CvPage[];
  isUploading: boolean;
  onUpload: (lang: 'es' | 'en') => void;
  onDelete: (lang: 'es' | 'en') => void;
}

function LangSection({
  lang,
  pages,
  isUploading,
  onUpload,
  onDelete,
}: LangSectionProps) {
  const colors = useColors();
  const label = LANG_LABELS[lang]!;
  const hasPages = pages.length > 0;

  return (
    <View
      style={[
        styles.section,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      {/* Header */}
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleBlock}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            {label.title}
          </Text>
          <Text style={[styles.sectionSubtitle, { color: colors.mutedForeground }]}>
            {label.subtitle}
          </Text>
          {hasPages && (
            <Text style={[styles.pageCount, { color: colors.mutedForeground }]}>
              {pages.length} {pages.length === 1 ? 'página' : 'páginas'}
            </Text>
          )}
        </View>

        <View style={styles.sectionActions}>
          {/* Upload button */}
          {isUploading ? (
            <ActivityIndicator color={colors.primary} size="small" />
          ) : (
            <Pressable
              style={({ pressed }) => [
                styles.actionBtn,
                { backgroundColor: colors.primary, opacity: pressed ? 0.7 : 1 },
              ]}
              onPress={() => onUpload(lang)}
            >
              <Feather name="upload" size={16} color={colors.primaryForeground} />
            </Pressable>
          )}

          {/* Delete button */}
          {hasPages && !isUploading && (
            <Pressable
              style={({ pressed }) => [
                styles.actionBtn,
                { backgroundColor: colors.muted, opacity: pressed ? 0.7 : 1, marginTop: 8 },
              ]}
              onPress={() => onDelete(lang)}
            >
              <Feather name="trash-2" size={16} color={colors.mutedForeground} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Page previews */}
      {hasPages ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.previewScroll}
        >
          {pages.map((page) => {
            const imageUrl = page.src.startsWith('http')
              ? page.src
              : `https://${DOMAIN}${page.src}`;
            return (
              <View key={page.id} style={styles.pagePreviewWrap}>
                <Image
                  source={{ uri: imageUrl }}
                  style={styles.pagePreview}
                  contentFit="contain"
                />
                <Text style={[styles.pageLabel, { color: colors.mutedForeground }]}>
                  {page.pageIndex + 1}
                </Text>
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <View style={[styles.emptySlot, { backgroundColor: colors.muted }]}>
          <Feather name="file" size={28} color={colors.mutedForeground} />
          <Text style={[styles.emptyHint, { color: colors.mutedForeground }]}>
            Sin páginas — sube un PDF con ↑
          </Text>
        </View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Confirmation Sheet
// ---------------------------------------------------------------------------

interface PendingConversion {
  lang: 'es' | 'en';
  pages: ConvertCvPdfPagePreview[];
}

interface ConfirmSheetProps {
  pending: PendingConversion;
  currentPages: CvPage[];
  isCommitting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

function ConfirmSheet({ pending, currentPages, isCommitting, onConfirm, onCancel }: ConfirmSheetProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const langLabel = LANG_LABELS[pending.lang]?.title ?? pending.lang.toUpperCase();
  const hasCurrent = currentPages.length > 0;

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={onCancel}
    >
      <View style={styles.sheetOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={isCommitting ? undefined : onCancel} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.card,
              paddingBottom: insets.bottom + 16,
            },
          ]}
        >
          {/* Handle */}
          <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />

          <Text style={[styles.sheetTitle, { color: colors.foreground }]}>
            Vista previa — {langLabel}
          </Text>
          <Text style={[styles.sheetSubtitle, { color: colors.mutedForeground }]}>
            {pending.pages.length} {pending.pages.length === 1 ? 'página nueva' : 'páginas nuevas'} — ¿confirmas el reemplazo?
          </Text>

          {/* Current pages row (only when there are existing pages) */}
          {hasCurrent && (
            <View style={styles.sheetRow}>
              <View style={styles.sheetRowHeader}>
                <View style={[styles.sheetRowBadge, { backgroundColor: colors.muted }]}>
                  <Text style={[styles.sheetRowBadgeText, { color: colors.mutedForeground }]}>
                    Actual
                  </Text>
                </View>
                <Text style={[styles.sheetRowCount, { color: colors.mutedForeground }]}>
                  {currentPages.length} {currentPages.length === 1 ? 'página' : 'páginas'}
                </Text>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.sheetThumbnails}
              >
                {currentPages.map((page) => {
                  const uri = page.src.startsWith('http')
                    ? page.src
                    : `https://${DOMAIN}${page.src}`;
                  return (
                    <View key={page.id} style={styles.pagePreviewWrap}>
                      <Image
                        source={{ uri }}
                        style={styles.sheetPagePreview}
                        contentFit="contain"
                      />
                      <Text style={[styles.pageLabel, { color: colors.mutedForeground }]}>
                        {page.pageIndex + 1}
                      </Text>
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {/* New pages row */}
          <View style={styles.sheetRow}>
            <View style={styles.sheetRowHeader}>
              <View style={[styles.sheetRowBadge, { backgroundColor: colors.primary }]}>
                <Text style={[styles.sheetRowBadgeText, { color: colors.primaryForeground }]}>
                  Nuevo
                </Text>
              </View>
              <Text style={[styles.sheetRowCount, { color: colors.mutedForeground }]}>
                {pending.pages.length} {pending.pages.length === 1 ? 'página' : 'páginas'}
              </Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.sheetThumbnails}
            >
              {pending.pages.map((page, i) => {
                const uri = page.previewSrc.startsWith('http')
                  ? page.previewSrc
                  : `https://${DOMAIN}${page.previewSrc}`;
                return (
                  <View key={page.objectPath} style={styles.pagePreviewWrap}>
                    <Image
                      source={{ uri }}
                      style={styles.sheetPagePreview}
                      contentFit="contain"
                    />
                    <Text style={[styles.pageLabel, { color: colors.mutedForeground }]}>
                      {i + 1}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>
          </View>

          {/* Actions */}
          <View style={styles.sheetActions}>
            <Pressable
              style={({ pressed }) => [
                styles.sheetBtn,
                styles.sheetCancelBtn,
                { backgroundColor: colors.muted, opacity: pressed ? 0.7 : 1 },
              ]}
              onPress={onCancel}
              disabled={isCommitting}
            >
              <Text style={[styles.sheetBtnText, { color: colors.mutedForeground }]}>
                Cancelar
              </Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.sheetBtn,
                styles.sheetConfirmBtn,
                { backgroundColor: colors.primary, opacity: pressed || isCommitting ? 0.7 : 1 },
              ]}
              onPress={onConfirm}
              disabled={isCommitting}
            >
              {isCommitting ? (
                <ActivityIndicator color={colors.primaryForeground} size="small" />
              ) : (
                <>
                  <Feather name="check" size={16} color={colors.primaryForeground} />
                  <Text style={[styles.sheetBtnText, { color: colors.primaryForeground }]}>
                    Guardar
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Main Screen
// ---------------------------------------------------------------------------

export default function CvScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [uploadingLang, setUploadingLang] = useState<'es' | 'en' | null>(null);
  const [pending, setPending] = useState<PendingConversion | null>(null);
  const [isCommitting, setIsCommitting] = useState(false);

  const { data: allPages = [], isLoading, refetch } = useGetCvPages();
  const { mutateAsync: requestUploadUrl } = useRequestUploadUrl();
  const { mutateAsync: convertCvPdf } = useConvertCvPdf();
  const { mutateAsync: commitCvPages } = useCommitCvPages();
  const { mutateAsync: deleteCvPagesByLang } = useDeleteCvPagesByLang();
  const { mutateAsync: discardCvPreview } = useDiscardCvPreview();

  const pagesEs = allPages.filter((p) => p.lang === 'es').sort((a, b) => a.pageIndex - b.pageIndex);
  const pagesEn = allPages.filter((p) => p.lang === 'en').sort((a, b) => a.pageIndex - b.pageIndex);

  const invalidate = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: getGetCvPagesQueryKey() });
  }, [queryClient]);

  const handleUpload = useCallback(
    async (lang: 'es' | 'en') => {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      // Pick a PDF file
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) return;

      const asset = result.assets[0];
      const uri = asset.uri;
      const fileName = asset.name ?? `cv-${lang}-${Date.now()}.pdf`;
      const fileSize = asset.size ?? 1;
      const contentType = 'application/pdf';

      setUploadingLang(lang);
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

        // Step 3: Convert PDF → page images (no DB write yet)
        const conversion = await convertCvPdf({ data: { objectPath, lang } });

        // Step 4: Show confirmation sheet
        setPending({ lang, pages: conversion.pages });
      } catch (err) {
        console.error('CV upload error', err);
        Alert.alert('Error', 'No se pudo convertir el CV. Inténtalo de nuevo.');
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } finally {
        setUploadingLang(null);
      }
    },
    [requestUploadUrl, convertCvPdf],
  );

  const handleConfirm = useCallback(async () => {
    if (!pending) return;
    setIsCommitting(true);
    try {
      await commitCvPages({
        data: {
          lang: pending.lang,
          objectPaths: pending.pages.map((p) => p.objectPath),
        },
      });
      setPending(null);
      await invalidate();
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('¡Listo!', `CV ${pending.lang.toUpperCase()} actualizado correctamente.`);
    } catch (err) {
      console.error('CV commit error', err);
      Alert.alert('Error', 'No se pudo guardar el CV. Inténtalo de nuevo.');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsCommitting(false);
    }
  }, [pending, commitCvPages, invalidate]);

  const handleCancel = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const objectPaths = pending?.pages.map((p) => p.objectPath) ?? [];
    setPending(null);
    if (objectPaths.length > 0) {
      // Best-effort cleanup — don't await or surface errors to the user.
      discardCvPreview({ data: { objectPaths } }).catch((err) => {
        console.warn('CV preview discard failed (non-critical)', err);
      });
    }
  }, [pending, discardCvPreview]);

  const handleDelete = useCallback(
    async (lang: 'es' | 'en') => {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      Alert.alert(
        'Eliminar CV',
        `¿Eliminar todas las páginas del CV en ${lang === 'es' ? 'español' : 'inglés'}?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Eliminar',
            style: 'destructive',
            onPress: async () => {
              try {
                await deleteCvPagesByLang({ lang });
                await invalidate();
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              } catch {
                Alert.alert('Error', 'No se pudo eliminar el CV.');
              }
            },
          },
        ],
      );
    },
    [deleteCvPagesByLang, invalidate],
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
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>
          Currículum Vitae
        </Text>
        <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
          Sube un PDF para previsualizar antes de guardar
        </Text>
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
          refreshing={false}
          onScrollEndDrag={refetch as () => void}
        >
          <LangSection
            lang="es"
            pages={pagesEs}
            isUploading={uploadingLang === 'es'}
            onUpload={handleUpload}
            onDelete={handleDelete}
          />
          <LangSection
            lang="en"
            pages={pagesEn}
            isUploading={uploadingLang === 'en'}
            onUpload={handleUpload}
            onDelete={handleDelete}
          />
        </ScrollView>
      )}

      {/* Confirmation sheet */}
      {pending && (
        <ConfirmSheet
          pending={pending}
          currentPages={
            pending.lang === 'es' ? pagesEs : pagesEn
          }
          isCommitting={isCommitting}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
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

  content: {
    padding: 16,
    gap: 16,
  },

  section: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    padding: 16,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  sectionTitleBlock: {
    flex: 1,
    gap: 2,
  },
  sectionTitle: {
    fontSize: 17,
    fontFamily: 'Inter_600SemiBold',
  },
  sectionSubtitle: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  pageCount: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    marginTop: 4,
  },
  sectionActions: {
    alignItems: 'center',
    marginLeft: 12,
  },
  actionBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  previewScroll: {
    gap: 10,
    paddingVertical: 4,
  },
  pagePreviewWrap: {
    alignItems: 'center',
    gap: 4,
  },
  pagePreview: {
    width: 90,
    height: 127,
    borderRadius: 4,
    backgroundColor: '#fff',
  },
  pageLabel: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
  },

  emptySlot: {
    height: 90,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    flexDirection: 'row',
  },
  emptyHint: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    fontStyle: 'italic',
  },

  // Confirmation sheet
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
    gap: 12,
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
  },
  sheetThumbnails: {
    gap: 10,
    paddingVertical: 8,
  },
  sheetPagePreview: {
    width: 110,
    height: 155,
    borderRadius: 6,
    backgroundColor: '#fff',
  },
  sheetRow: {
    gap: 6,
  },
  sheetRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sheetRowBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  sheetRowBadgeText: {
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: 0.3,
  },
  sheetRowCount: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  sheetBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: 12,
  },
  sheetCancelBtn: {},
  sheetConfirmBtn: {},
  sheetBtnText: {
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
