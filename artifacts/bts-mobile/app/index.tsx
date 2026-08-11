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
import {
  useGetBehindTheSeamsCaptions,
  type BehindTheSeamsCaption,
} from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/auth';
import { BTS_GALLERY } from '@/data/bts';

const DOMAIN = process.env.EXPO_PUBLIC_DOMAIN ?? '';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface GalleryItem {
  src: string;
  captionEs: string;
  captionEn: string;
  hasOverride: boolean;
}

// ---------------------------------------------------------------------------
// Login Screen
// ---------------------------------------------------------------------------

function LoginScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { signIn, isLoading } = useAuth();

  const handleSignIn = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await signIn();
  };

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
      {/* Needle icon placeholder */}
      <View style={[styles.loginIcon, { backgroundColor: colors.muted }]}>
        <Feather name="scissors" size={36} color={colors.primary} />
      </View>

      <Text style={[styles.loginTitle, { color: colors.foreground }]}>
        Detrás de las Costuras
      </Text>
      <Text style={[styles.loginSubtitle, { color: colors.mutedForeground }]}>
        Behind the Seams
      </Text>
      <Text style={[styles.loginHint, { color: colors.mutedForeground }]}>
        Inicia sesión para editar los pies de foto
      </Text>

      <Pressable
        style={({ pressed }) => [
          styles.loginButton,
          { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
        ]}
        onPress={handleSignIn}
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
// Gallery Item
// ---------------------------------------------------------------------------

interface GalleryItemCardProps {
  item: GalleryItem;
  index: number;
}

function GalleryItemCard({ item, index }: GalleryItemCardProps) {
  const colors = useColors();
  const imageUrl = `https://${DOMAIN}${item.src}`;

  const handleEdit = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({
      pathname: '/edit',
      params: {
        src: item.src,
        defaultCaptionEs: item.captionEs,
        defaultCaptionEn: item.captionEn,
      },
    });
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Image
        source={{ uri: imageUrl }}
        style={styles.cardImage}
        contentFit="cover"
        transition={300}
      />

      {/* Badge for photos with edited captions */}
      {item.hasOverride && (
        <View style={[styles.overrideBadge, { backgroundColor: colors.primary }]}>
          <Feather name="edit-2" size={9} color={colors.primaryForeground} />
        </View>
      )}

      <View style={styles.cardBody}>
        <View style={styles.cardTextBlock}>
          <Text
            style={[styles.captionEs, { color: colors.foreground }]}
            numberOfLines={2}
          >
            {item.captionEs}
          </Text>
          <Text
            style={[styles.captionEn, { color: colors.mutedForeground }]}
            numberOfLines={2}
          >
            {item.captionEn}
          </Text>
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
          testID={`edit-item-${index}`}
        >
          <Feather name="edit-2" size={16} color={colors.primary} />
        </Pressable>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Gallery Screen
// ---------------------------------------------------------------------------

function GalleryScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, signOut } = useAuth();

  const { data: overrides = [], isLoading, refetch, isRefetching } =
    useGetBehindTheSeamsCaptions();

  // Merge static gallery with DB overrides
  const items: GalleryItem[] = BTS_GALLERY.map((base) => {
    const override = overrides.find((o: BehindTheSeamsCaption) => o.src === base.src);
    return {
      src: base.src,
      captionEs: override?.captionEs ?? base.captionEs,
      captionEn: override?.captionEn ?? base.captionEn,
      hasOverride: !!override,
    };
  });

  const handleSignOut = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await signOut();
  }, [signOut]);

  const displayName =
    user?.firstName ??
    user?.email?.split('@')[0] ??
    'Inés';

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
        <View>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>
            Detrás de las Costuras
          </Text>
          <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
            Hola, {displayName}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
          <Pressable
            onPress={async () => {
              await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/edit-credits');
            }}
            style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
            testID="edit-credits-btn"
          >
            <Feather name="award" size={20} color={colors.mutedForeground} />
          </Pressable>
          <Pressable
            onPress={async () => {
              await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/sustainability');
            }}
            style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
          >
            <Feather name="camera" size={20} color={colors.mutedForeground} />
          </Pressable>
          <Pressable
            onPress={async () => {
              await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/cv');
            }}
            style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
          >
            <Feather name="file-text" size={20} color={colors.mutedForeground} />
          </Pressable>
          <Pressable
            onPress={async () => {
              await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/material-lab');
            }}
            style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
          >
            <Feather name="layers" size={20} color={colors.mutedForeground} />
          </Pressable>
          <Pressable
            onPress={async () => {
              await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/travel');
            }}
            style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
          >
            <Feather name="map-pin" size={20} color={colors.mutedForeground} />
          </Pressable>
          <Pressable
            onPress={async () => {
              await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/playlists');
            }}
            style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
          >
            <Feather name="music" size={20} color={colors.mutedForeground} />
          </Pressable>
          <Pressable
            onPress={async () => {
              await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              router.push('/collections' as any);
            }}
            style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
          >
            <Feather name="folder" size={20} color={colors.mutedForeground} />
          </Pressable>
          <Pressable
            onPress={async () => {
              await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              router.push('/final-projects' as any);
            }}
            style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
          >
            <Feather name="book-open" size={20} color={colors.mutedForeground} />
          </Pressable>
          <Pressable
            onPress={async () => {
              await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/about');
            }}
            style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
          >
            <Feather name="user" size={20} color={colors.mutedForeground} />
          </Pressable>
          <Pressable
            onPress={handleSignOut}
            style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
            testID="sign-out-btn"
          >
            <Feather name="log-out" size={20} color={colors.mutedForeground} />
          </Pressable>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.src}
          renderItem={({ item, index }) => (
            <GalleryItemCard item={item} index={index} />
          )}
          contentContainerStyle={[
            styles.list,
            {
              paddingBottom:
                insets.bottom + (Platform.OS === 'web' ? 34 : 16),
            },
          ]}
          scrollEnabled={items.length > 0}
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
              <Feather name="image" size={32} color={colors.mutedForeground} />
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
                Sin fotos disponibles
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Root export — picks screen based on auth state
// ---------------------------------------------------------------------------

export default function HomeScreen() {
  const { isAuthenticated, isLoading } = useAuth();
  const colors = useColors();

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  return isAuthenticated ? <GalleryScreen /> : <LoginScreen />;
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

  // Login
  loginContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
    gap: 12,
  },
  loginIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  loginTitle: {
    fontSize: 22,
    fontFamily: 'Inter_600SemiBold',
    textAlign: 'center',
  },
  loginSubtitle: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    marginBottom: 4,
  },
  loginHint: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    marginBottom: 16,
  },
  loginButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 8,
  },
  loginButtonText: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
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
    height: 200,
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
  editButton: {
    width: 36,
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Empty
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
