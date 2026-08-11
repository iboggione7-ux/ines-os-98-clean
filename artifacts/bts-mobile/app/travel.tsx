import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import {
  useGetTravelCaptions,
  type TravelCaption,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';

const DOMAIN = process.env.EXPO_PUBLIC_DOMAIN ?? '';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface TravelGalleryEntry {
  id: number;
  src: string;
  locationEs: string | null;
  locationEn: string | null;
  dateEs: string | null;
  dateEn: string | null;
}

interface TravelItem {
  photoId: number;
  displaySrc: string;
  locationEs: string;
  locationEn: string;
  dateEs: string;
  dateEn: string;
  hasOverride: boolean;
}

// ---------------------------------------------------------------------------
// Photo Card
// ---------------------------------------------------------------------------

interface PhotoCardProps {
  item: TravelItem;
  index: number;
}

function PhotoCard({ item, index }: PhotoCardProps) {
  const colors = useColors();

  const handleEdit = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({
      pathname: '/edit-travel',
      params: {
        photoId: String(item.photoId),
        defaultLocationEs: item.locationEs,
        defaultLocationEn: item.locationEn,
        defaultDateEs: item.dateEs,
        defaultDateEn: item.dateEn,
      },
    });
  }, [item]);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      <Image
        source={{ uri: item.displaySrc }}
        style={styles.cardImage}
        contentFit="cover"
        transition={300}
      />

      {/* Badge for photos with edited captions */}
      {item.hasOverride && (
        <View
          style={[styles.overrideBadge, { backgroundColor: colors.primary }]}
        >
          <Feather name="edit-2" size={9} color={colors.primaryForeground} />
        </View>
      )}

      <View style={styles.cardBody}>
        <View style={styles.cardTextBlock}>
          <Text
            style={[styles.photoId, { color: colors.mutedForeground }]}
          >
            Foto #{item.photoId}
          </Text>
          {item.locationEs ? (
            <Text
              style={[styles.captionEs, { color: colors.foreground }]}
              numberOfLines={1}
            >
              {item.locationEs}
              {item.dateEs ? ` · ${item.dateEs}` : ''}
            </Text>
          ) : null}
          {item.locationEn ? (
            <Text
              style={[styles.captionEn, { color: colors.mutedForeground }]}
              numberOfLines={1}
            >
              {item.locationEn}
              {item.dateEn ? ` · ${item.dateEn}` : ''}
            </Text>
          ) : (
            <Text
              style={[styles.emptyHint, { color: colors.mutedForeground }]}
            >
              Sin etiquetas — toca ✎ para añadir
            </Text>
          )}
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.editButton,
            {
              backgroundColor: colors.muted,
              opacity: pressed ? 0.6 : 1,
            },
          ]}
          onPress={handleEdit}
          testID={`edit-travel-${index}`}
        >
          <Feather name="edit-2" size={16} color={colors.primary} />
        </Pressable>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Travel Screen
// ---------------------------------------------------------------------------

export default function TravelScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  // Fetch gallery photos (public endpoint)
  const {
    data: gallery,
    isLoading: galleryLoading,
    refetch: refetchGallery,
    isRefetching: isRefetchingGallery,
  } = useQuery<TravelGalleryEntry[]>({
    queryKey: ['travel-gallery'],
    queryFn: () =>
      fetch(`https://${DOMAIN}/api/travel/gallery`).then((r) => r.json()),
    staleTime: 30_000,
  });

  // Fetch caption overrides
  const {
    data: captions = [],
    isLoading: captionsLoading,
    refetch: refetchCaptions,
    isRefetching: isRefetchingCaptions,
  } = useGetTravelCaptions();

  const isLoading = galleryLoading || captionsLoading;
  const isRefetching = isRefetchingGallery || isRefetchingCaptions;

  const refetch = useCallback(async () => {
    await Promise.all([refetchGallery(), refetchCaptions()]);
  }, [refetchGallery, refetchCaptions]);

  // Merge gallery with caption overrides
  const items: TravelItem[] = (gallery ?? []).map((entry) => {
    const override = captions.find(
      (c: TravelCaption) => c.photoId === entry.id,
    );
    const displaySrc = entry.src.startsWith('http')
      ? entry.src
      : `https://${DOMAIN}${entry.src}`;
    return {
      photoId: entry.id,
      displaySrc,
      locationEs: override?.locationEs ?? entry.locationEs ?? '',
      locationEn: override?.locationEn ?? entry.locationEn ?? '',
      dateEs: override?.dateEs ?? entry.dateEs ?? '',
      dateEn: override?.dateEn ?? entry.dateEn ?? '',
      hasOverride: !!override,
    };
  });

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.background,
            borderBottomColor: colors.border,
            paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 12),
          },
        ]}
      >
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [
            styles.backBtn,
            { opacity: pressed ? 0.5 : 1 },
          ]}
        >
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>
            Viajes
          </Text>
          <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
            Travel Gallery
          </Text>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.photoId)}
          renderItem={({ item, index }) => (
            <PhotoCard item={item} index={index} />
          )}
          contentContainerStyle={[
            styles.list,
            {
              paddingBottom:
                insets.bottom + (Platform.OS === 'web' ? 34 : 16),
            },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Feather name="map-pin" size={32} color={colors.mutedForeground} />
              <Text
                style={[styles.emptyText, { color: colors.mutedForeground }]}
              >
                Sin fotos de viaje todavía
              </Text>
            </View>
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
  screen: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  backBtn: {
    paddingBottom: 2,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Inter_700Bold',
  },
  headerSub: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    marginTop: 2,
  },

  // List
  list: {
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
  },

  // Card
  card: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  cardImage: {
    width: '100%',
    height: 180,
  },
  overrideBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardBody: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 10,
  },
  cardTextBlock: {
    flex: 1,
    gap: 2,
  },
  photoId: {
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  captionEs: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
    lineHeight: 20,
  },
  captionEn: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    lineHeight: 18,
  },
  emptyHint: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    fontStyle: 'italic',
  },
  editButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Empty state
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
  },
});
