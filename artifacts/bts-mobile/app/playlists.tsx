import React, { useCallback, useState, useMemo } from 'react';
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
  useGetMusicTracks,
  useDeleteMusicTrack,
  useReorderMusicTracks,
  getGetMusicTracksQueryKey,
  type MusicTrack,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/auth';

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
        <Feather name="music" size={36} color={colors.primary} />
      </View>
      <Text style={[styles.loginTitle, { color: colors.foreground }]}>Playlists</Text>
      <Text style={[styles.loginSubtitle, { color: colors.mutedForeground }]}>
        Music management
      </Text>
      <Text style={[styles.loginHint, { color: colors.mutedForeground }]}>
        Inicia sesión para gestionar las playlists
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
// Track Row (inside DraggableFlatList)
// ---------------------------------------------------------------------------

interface TrackRowProps {
  item: MusicTrack;
  drag: () => void;
  isActive: boolean;
  onDelete: (track: MusicTrack) => void;
  onEdit: (track: MusicTrack) => void;
}

function TrackRow({ item, drag, isActive, onDelete, onEdit }: TrackRowProps) {
  const colors = useColors();

  return (
    <View
      style={[
        styles.trackRow,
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
        style={styles.dragHandle}
        hitSlop={8}
      >
        <Feather name="menu" size={18} color={colors.mutedForeground} />
      </Pressable>

      {/* Track info */}
      <View style={styles.trackInfo}>
        <Text style={[styles.trackTitle, { color: colors.foreground }]} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={[styles.trackArtist, { color: colors.mutedForeground }]} numberOfLines={1}>
          {item.artist}
        </Text>
      </View>

      {/* Edit */}
      <Pressable
        style={({ pressed }) => [
          styles.trackAction,
          { backgroundColor: colors.muted, opacity: pressed ? 0.6 : 1 },
        ]}
        onPress={() => onEdit(item)}
        hitSlop={4}
      >
        <Feather name="edit-2" size={15} color={colors.mutedForeground} />
      </Pressable>

      {/* Delete */}
      <Pressable
        style={({ pressed }) => [
          styles.trackAction,
          { backgroundColor: colors.muted, opacity: pressed ? 0.6 : 1 },
        ]}
        onPress={() => onDelete(item)}
        hitSlop={4}
      >
        <Feather name="trash-2" size={15} color={colors.mutedForeground} />
      </Pressable>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Playlist Section
// ---------------------------------------------------------------------------

interface PlaylistSectionProps {
  playlistKey: string;
  tracks: MusicTrack[];
  onAddTrack: (playlistKey: string) => void;
  onDeleteTrack: (track: MusicTrack) => void;
  onEditTrack: (track: MusicTrack) => void;
  onReorder: (playlistKey: string, data: MusicTrack[]) => void;
}

function PlaylistSection({
  playlistKey,
  tracks,
  onAddTrack,
  onDeleteTrack,
  onEditTrack,
  onReorder,
}: PlaylistSectionProps) {
  const colors = useColors();
  const [expanded, setExpanded] = useState(true);

  const handleDragEnd = useCallback(
    ({ data }: DragEndParams<MusicTrack>) => {
      onReorder(playlistKey, data);
    },
    [playlistKey, onReorder]
  );

  const renderTrack = useCallback(
    ({ item, drag, isActive }: RenderItemParams<MusicTrack>) => (
      <TrackRow item={item} drag={drag} isActive={isActive} onDelete={onDeleteTrack} onEdit={onEditTrack} />
    ),
    [onDeleteTrack, onEditTrack]
  );

  return (
    <View style={[styles.section, { borderColor: colors.border }]}>
      {/* Section header */}
      <Pressable
        style={[styles.sectionHeader, { backgroundColor: colors.card }]}
        onPress={async () => {
          await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setExpanded((v) => !v);
        }}
      >
        <View style={styles.sectionHeaderLeft}>
          <Feather name="music" size={15} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
            {playlistKey}
          </Text>
          <View style={[styles.countBadge, { backgroundColor: colors.muted }]}>
            <Text style={[styles.countText, { color: colors.mutedForeground }]}>
              {tracks.length}
            </Text>
          </View>
        </View>
        <View style={styles.sectionHeaderRight}>
          <Pressable
            style={({ pressed }) => [
              styles.addBtn,
              { backgroundColor: colors.primary, opacity: pressed ? 0.7 : 1 },
            ]}
            onPress={async (e) => {
              e.stopPropagation();
              await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              onAddTrack(playlistKey);
            }}
          >
            <Feather name="plus" size={14} color={colors.primaryForeground} />
          </Pressable>
          <Feather
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={colors.mutedForeground}
          />
        </View>
      </Pressable>

      {/* Track list */}
      {expanded && (
        <View style={styles.trackList}>
          {tracks.length === 0 ? (
            <Text style={[styles.emptyHint, { color: colors.mutedForeground }]}>
              Sin canciones — toca + para añadir
            </Text>
          ) : (
            <DraggableFlatList
              data={tracks}
              keyExtractor={(item) => String(item.id)}
              renderItem={renderTrack}
              onDragEnd={handleDragEnd}
              scrollEnabled={false}
              activationDistance={5}
            />
          )}
        </View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Main Screen
// ---------------------------------------------------------------------------

function PlaylistsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const { data: tracks = [], isLoading, refetch, isRefetching } = useGetMusicTracks();
  const { mutateAsync: deleteTrack } = useDeleteMusicTrack();
  const { mutateAsync: reorder } = useReorderMusicTracks();

  const invalidate = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: getGetMusicTracksQueryKey() });
  }, [queryClient]);

  // Group tracks by playlistKey, preserving sort order
  const grouped = useMemo(() => {
    const map = new Map<string, MusicTrack[]>();
    for (const track of tracks) {
      if (!map.has(track.playlistKey)) map.set(track.playlistKey, []);
      map.get(track.playlistKey)!.push(track);
    }
    return map;
  }, [tracks]);

  const playlistKeys = useMemo(() => Array.from(grouped.keys()), [grouped]);

  const handleAddTrack = useCallback(async (playlistKey: string) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: '/add-track', params: { playlistKey } });
  }, []);

  const handleEditTrack = useCallback(async (track: MusicTrack) => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({
      pathname: '/edit-track',
      params: {
        id: String(track.id),
        title: track.title,
        artist: track.artist,
        previewUrl: track.previewUrl ?? '',
      },
    });
  }, []);

  const handleNewPlaylist = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({ pathname: '/add-track', params: { playlistKey: '' } });
  }, []);

  const handleDeleteTrack = useCallback(
    async (track: MusicTrack) => {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      Alert.alert(
        'Eliminar canción',
        `¿Eliminar "${track.title}" de ${track.artist}?`,
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Eliminar',
            style: 'destructive',
            onPress: async () => {
              try {
                await deleteTrack({ id: track.id });
                await invalidate();
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              } catch {
                Alert.alert('Error', 'No se pudo eliminar la canción.');
              }
            },
          },
        ]
      );
    },
    [deleteTrack, invalidate]
  );

  const handleReorder = useCallback(
    async (playlistKey: string, data: MusicTrack[]) => {
      // Optimistically update the cache
      const prev = queryClient.getQueryData<MusicTrack[]>(getGetMusicTracksQueryKey()) ?? [];
      const updated = prev.map((t) => {
        const newIndex = data.findIndex((d) => d.id === t.id);
        if (newIndex === -1) return t;
        return { ...t, sortOrder: newIndex + 1 };
      });
      queryClient.setQueryData(getGetMusicTracksQueryKey(), updated);

      // Persist
      try {
        const order = data.map((track, i) => ({ id: track.id, sortOrder: i + 1 }));
        await reorder({ data: { order } });
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {
        // Rollback on failure
        queryClient.setQueryData(getGetMusicTracksQueryKey(), prev);
        Alert.alert('Error', 'No se pudo guardar el nuevo orden.');
      }
    },
    [queryClient, reorder]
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
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>Playlists</Text>
          <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>
            Gestionar canciones
          </Text>
        </View>
        <Pressable
          style={({ pressed }) => [
            styles.newPlaylistBtn,
            { backgroundColor: colors.primary, opacity: pressed ? 0.7 : 1 },
          ]}
          onPress={handleNewPlaylist}
        >
          <Feather name="plus" size={16} color={colors.primaryForeground} />
          <Text style={[styles.newPlaylistBtnText, { color: colors.primaryForeground }]}>
            Nueva
          </Text>
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: insets.bottom + 32 },
          ]}
          refreshControl={
            <RefreshControl refreshing={isRefetching} onRefresh={refetch} />
          }
        >
          {playlistKeys.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Feather name="music" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
                Sin playlists
              </Text>
              <Text style={[styles.emptyHint, { color: colors.mutedForeground }]}>
                Toca "Nueva" para crear tu primera playlist
              </Text>
            </View>
          ) : (
            playlistKeys.map((key) => (
              <PlaylistSection
                key={key}
                playlistKey={key}
                tracks={grouped.get(key) ?? []}
                onAddTrack={handleAddTrack}
                onDeleteTrack={handleDeleteTrack}
                onEditTrack={handleEditTrack}
                onReorder={handleReorder}
              />
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Root export
// ---------------------------------------------------------------------------

export default function PlaylistsRootScreen() {
  const { user } = useAuth();
  return user ? <PlaylistsScreen /> : <LoginScreen />;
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  newPlaylistBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  newPlaylistBtnText: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },

  listContent: { padding: 16, gap: 14 },

  // Sections
  section: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  sectionHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
    flex: 1,
  },
  countBadge: {
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
    minWidth: 22,
    alignItems: 'center',
  },
  countText: {
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
  },
  addBtn: {
    width: 28,
    height: 28,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },

  trackList: {
    paddingHorizontal: 10,
    paddingBottom: 10,
    paddingTop: 4,
  },

  // Track row
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    marginVertical: 3,
    paddingRight: 8,
  },
  dragHandle: {
    padding: 12,
  },
  trackInfo: {
    flex: 1,
    paddingVertical: 10,
    gap: 2,
  },
  trackTitle: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  trackArtist: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  trackAction: {
    width: 32,
    height: 32,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },

  // Empty
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 17,
    fontFamily: 'Inter_600SemiBold',
  },
  emptyHint: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 16,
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
