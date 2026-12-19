import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ShopBrowsePanel } from '@/components/shop-browse-panel';
import { BadgeCheck, MessageCircle, Plus, Search } from 'lucide-react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import {
  formatRelativeTime,
  POST_CATEGORIES,
  type CommunityPost,
  type PostCategory,
} from '@/types/community';
import { CardRadius, Spacing } from '@/constants/theme';
import { useCommunity, type PostBrowseFilters } from '@/context/community';
import { useExploreSegment, type ExploreSegment } from '@/hooks/use-explore-segment';
import { useTheme } from '@/hooks/use-theme';

type FilterCategory = 'All' | PostCategory;
type ResolutionFilter = 'All' | 'Solved' | 'Open';

function resolutionToApi(filter: ResolutionFilter): PostBrowseFilters['resolution'] {
  if (filter === 'Solved') return 'solved';
  if (filter === 'Open') return 'open';
  return 'all';
}

export default function CommunityScreen() {
  const theme = useTheme();
  const { segment } = useLocalSearchParams<{ segment?: string }>();
  const {
    posts,
    isLoading,
    isLoadingMore,
    error,
    postsTotal,
    postsPage,
    postsLastPage,
    setBrowseFilters,
    loadMorePosts,
    refreshPosts,
  } = useCommunity();
  const { segment: savedSegment, setSegment: setSavedSegment } = useExploreSegment();
  const explore: ExploreSegment = segment === 'shop' ? 'shop' : savedSegment;
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterCategory>('All');
  const [resolution, setResolution] = useState<ResolutionFilter>('All');

  useEffect(() => {
    const timer = setTimeout(() => {
      setBrowseFilters({
        q: query.trim() || undefined,
        category: filter,
        resolution: resolutionToApi(resolution),
      });
    }, 300);

    return () => clearTimeout(timer);
  }, [filter, query, resolution, setBrowseFilters]);

  return (
    <Screen scroll tabBarInset>
      <View style={styles.segmentRow}>
        {(['community', 'shop'] as ExploreSegment[]).map((item) => {
          const active = explore === item;
          const label = item === 'community' ? 'Community' : 'Shop';
          return (
            <Pressable
              key={item}
              onPress={() => {
                setSavedSegment(item);
                if (segment === 'shop' && item === 'community') {
                  router.setParams({ segment: '' });
                }
              }}
              style={[
                styles.segment,
                {
                  backgroundColor: active ? theme.primary : theme.surface,
                  borderColor: theme.border,
                },
              ]}>
              <ThemedText type="smallBold" style={{ color: active ? theme.onPrimary : theme.textSecondary }}>
                {label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>

      {explore === 'shop' ? (
        <ShopBrowsePanel />
      ) : (
        <>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <View style={styles.titleCopy}>
                <ThemedText style={styles.title}>Community</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {postsTotal > 0
                    ? `${postsTotal} post${postsTotal === 1 ? '' : 's'} · Ask for help and share plant knowledge`
                    : 'Ask for help and share plant knowledge'}
                </ThemedText>
              </View>
              <Pressable
                accessibilityLabel="Create post"
                onPress={() => router.push('/post/create')}
                style={[styles.fab, { backgroundColor: theme.primary }]}>
                <Plus size={22} color={theme.onPrimary} strokeWidth={2.2} />
              </Pressable>
            </View>

            <View style={[styles.searchBar, { borderColor: theme.border, backgroundColor: theme.surface }]}>
              <Search size={18} color={theme.textSecondary} strokeWidth={1.8} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search posts"
                placeholderTextColor={theme.textSecondary}
                style={[styles.searchInput, { color: theme.text }]}
              />
            </View>

            <View style={styles.filters}>
              {(['All', 'Solved', 'Open'] as ResolutionFilter[]).map((item) => {
                const active = resolution === item;
                return (
                  <Pressable
                    key={item}
                    onPress={() => setResolution(item)}
                    style={[
                      styles.chip,
                      { backgroundColor: active ? theme.text : theme.surface, borderColor: theme.border },
                    ]}>
                    <ThemedText type="small" style={{ color: active ? theme.onPrimary : theme.textSecondary }}>
                      {item}
                    </ThemedText>
                  </Pressable>
                );
              })}
              {/* Saved filter disabled until server bookmarks exist
              <Pressable ...>Saved</Pressable>
              */}
            </View>

            <View style={styles.filters}>
              {(['All', ...POST_CATEGORIES] as FilterCategory[]).map((item) => {
                const active = filter === item;
                return (
                  <Pressable
                    key={item}
                    onPress={() => setFilter(item)}
                    style={[
                      styles.chip,
                      { backgroundColor: active ? theme.primary : theme.surface, borderColor: theme.border },
                    ]}>
                    <ThemedText type="small" style={{ color: active ? theme.onPrimary : theme.textSecondary }}>
                      {item}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {error ? (
            <ThemedView type="backgroundElement" style={styles.empty}>
              <ThemedText type="smallBold">Could not load posts</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {error}
              </ThemedText>
              <Button title="Retry" onPress={() => void refreshPosts()} />
            </ThemedView>
          ) : null}

          {isLoading && posts.length === 0 ? (
            <ActivityIndicator color={theme.primary} style={styles.loader} />
          ) : null}

          <View style={styles.list}>
            {!isLoading && posts.length === 0 ? (
              <ThemedView type="backgroundElement" style={styles.empty}>
                <ThemedText type="smallBold">No posts yet</ThemedText>
                <ThemedText type="small" themeColor="textSecondary" style={styles.emptyCopy}>
                  Be the first to ask a plant question or share a tip.
                </ThemedText>
                <Button title="Create post" onPress={() => router.push('/post/create')} />
              </ThemedView>
            ) : (
              posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  commentCount={post.commentCount ?? 0}
                  acceptedPreview={post.acceptedAnswerPreview}
                  onPress={() =>
                    router.push({ pathname: '/post/[id]', params: { id: post.id } })
                  }
                />
              ))
            )}
          </View>

          {postsPage < postsLastPage ? (
            <Button
              title={isLoadingMore ? 'Loading…' : 'Load more'}
              variant="secondary"
              onPress={() => void loadMorePosts()}
              disabled={isLoadingMore}
              style={styles.loadMore}
            />
          ) : null}
        </>
      )}
    </Screen>
  );
}

function PostCard({
  post,
  commentCount,
  acceptedPreview,
  onPress,
}: {
  post: CommunityPost;
  commentCount: number;
  acceptedPreview?: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  const snippet = post.body.length > 120 ? `${post.body.slice(0, 120).trim()}…` : post.body;

  return (
    <Pressable onPress={onPress}>
      <ThemedView type="backgroundElement" style={styles.card}>
        <View style={styles.cardTop}>
          <View style={[styles.avatar, { backgroundColor: `${theme.primary}18` }]}>
            <ThemedText type="smallBold" style={{ color: theme.primary }}>
              {post.authorName.slice(0, 1).toUpperCase()}
            </ThemedText>
          </View>
          <View style={styles.meta}>
            <ThemedText type="smallBold">{post.authorName}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {formatRelativeTime(post.createdAt)}
            </ThemedText>
          </View>
          <View style={[styles.category, { backgroundColor: `${theme.primary}14` }]}>
            <ThemedText type="small" style={{ color: theme.primary }}>
              {post.category}
            </ThemedText>
          </View>
        </View>

        <ThemedText type="smallBold" style={styles.cardTitle}>
          {post.title}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {snippet}
        </ThemedText>

        {acceptedPreview ? (
          <View style={[styles.acceptedPreview, { backgroundColor: `${theme.primary}10` }]}>
            <BadgeCheck size={14} color={theme.primary} strokeWidth={1.8} />
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
              {acceptedPreview}
            </ThemedText>
          </View>
        ) : null}

        {post.imageUri ? <Image source={{ uri: post.imageUri }} style={styles.cardImage} /> : null}

        <View style={styles.cardFooter}>
          {/* Re-enable when likes API exists
          <View style={styles.stat}>
            <Heart size={16} color={theme.textSecondary} strokeWidth={1.8} />
            <ThemedText type="small" themeColor="textSecondary">
              {post.likes?.length ?? 0}
            </ThemedText>
          </View>
          */}
          <View style={styles.stat}>
            <MessageCircle size={16} color={theme.textSecondary} strokeWidth={1.8} />
            <ThemedText type="small" themeColor="textSecondary">
              {commentCount}
            </ThemedText>
          </View>
          {post.acceptedAnswerId ? (
            <View style={styles.solved}>
              <BadgeCheck size={16} color={theme.primary} strokeWidth={1.8} />
              <ThemedText type="small" style={{ color: theme.primary }}>
                Solved
              </ThemedText>
            </View>
          ) : null}
          {/* Re-enable bookmarks later
          <Pressable onPress={onToggleBookmark} hitSlop={8} accessibilityLabel="Bookmark post">
            <Bookmark ... />
          </Pressable>
          */}
        </View>
      </ThemedView>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  segmentRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginBottom: Spacing.three,
  },
  segment: {
    flex: 1,
    borderWidth: 1,
    borderRadius: CardRadius,
    paddingVertical: Spacing.two,
    alignItems: 'center',
  },
  header: {
    gap: Spacing.three,
    marginBottom: Spacing.three,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  titleCopy: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
  },
  fab: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
    borderRadius: CardRadius,
    paddingHorizontal: Spacing.three,
    minHeight: 48,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: Spacing.two,
  },
  filters: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  list: {
    gap: Spacing.three,
    paddingBottom: Spacing.four,
  },
  empty: {
    borderRadius: CardRadius,
    padding: Spacing.four,
    gap: Spacing.two,
    alignItems: 'flex-start',
    marginBottom: Spacing.three,
  },
  emptyCopy: {
    marginBottom: Spacing.two,
  },
  loader: {
    marginVertical: Spacing.four,
  },
  loadMore: {
    marginBottom: Spacing.four,
  },
  card: {
    borderRadius: CardRadius,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  meta: {
    flex: 1,
    gap: 2,
  },
  category: {
    borderRadius: 999,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  cardTitle: {
    fontSize: 16,
  },
  cardImage: {
    width: '100%',
    height: 160,
    borderRadius: Spacing.three,
    marginTop: Spacing.one,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    marginTop: Spacing.one,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  solved: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  acceptedPreview: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 8,
    padding: 10,
    borderRadius: 12,
  },
});