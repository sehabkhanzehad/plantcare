import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';

import { useSession } from '@/context/auth';
import { ApiError } from '@/lib/api-client';
import * as communityApi from '@/services/community-api';

import type { CommunityComment, CommunityPost, PostCategory } from '@/types/community';

export type { CommunityComment, CommunityPost, PostCategory };

type CreatePostInput = {
  authorId: string;
  authorName: string;
  title: string;
  body: string;
  category: PostCategory;
  imageUri?: string;
};

type AddCommentInput = {
  postId: string;
  authorId: string;
  authorName: string;
  body: string;
};

export type PostBrowseFilters = {
  q?: string;
  category?: PostCategory | 'All';
  resolution?: 'all' | 'solved' | 'open';
};

type CommunityContextValue = {
  posts: CommunityPost[];
  isLoading: boolean;
  isLoadingMore: boolean;
  error: string | null;
  postsTotal: number;
  postsPage: number;
  postsLastPage: number;
  browseFilters: PostBrowseFilters;
  setBrowseFilters: (filters: PostBrowseFilters) => void;
  refreshPosts: () => Promise<void>;
  loadMorePosts: () => Promise<void>;
  createPost: (input: CreatePostInput) => Promise<string>;
  addComment: (input: AddCommentInput) => Promise<void>;
  acceptAnswer: (postId: string, commentId: string, authorId: string) => Promise<boolean>;
  reportPost: (postId: string) => Promise<void>;
  getCommentsForPost: (postId: string) => CommunityComment[];
  ensureCommentsLoaded: (postId: string) => Promise<CommunityComment[]>;
  getPost: (id: string) => CommunityPost | undefined;
  fetchPostById: (id: string) => Promise<CommunityPost | undefined>;
};

const CommunityContext = createContext<CommunityContextValue | null>(null);

function postFiltersEqual(a: PostBrowseFilters, b: PostBrowseFilters): boolean {
  return (
    a.q === b.q &&
    a.category === b.category &&
    (a.resolution ?? 'all') === (b.resolution ?? 'all')
  );
}

export function useCommunity() {
  const value = useContext(CommunityContext);
  if (!value) {
    throw new Error('useCommunity must be wrapped in a <CommunityProvider />');
  }
  return value;
}

export function CommunityProvider({ children }: PropsWithChildren) {
  const { session } = useSession();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [postCache, setPostCache] = useState<Record<string, CommunityPost>>({});
  const [commentsByPost, setCommentsByPost] = useState<Record<string, CommunityComment[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [postsPage, setPostsPage] = useState(1);
  const [postsLastPage, setPostsLastPage] = useState(1);
  const [postsTotal, setPostsTotal] = useState(0);
  const [browseFilters, setBrowseFiltersState] = useState<PostBrowseFilters>({
    category: 'All',
    resolution: 'all',
  });
  const browseFiltersRef = useRef(browseFilters);
  browseFiltersRef.current = browseFilters;

  const mergePostsIntoCache = useCallback((items: CommunityPost[]) => {
    setPostCache((prev) => {
      const next = { ...prev };
      for (const item of items) {
        next[item.id] = item;
      }
      return next;
    });
  }, []);

  const loadPage = useCallback(
    async (page: number, append: boolean, filters?: PostBrowseFilters) => {
      const activeFilters = filters ?? browseFiltersRef.current;
      try {
        if (append) {
          setIsLoadingMore(true);
        } else {
          setIsLoading(true);
        }
        setError(null);

        const { posts: pagePosts, meta } = await communityApi.fetchPosts({
          page,
          per_page: 20,
          q: activeFilters.q,
          category: activeFilters.category,
          resolution: activeFilters.resolution ?? 'all',
        });

        mergePostsIntoCache(pagePosts);
        setPosts((prev) => (append ? [...prev, ...pagePosts] : pagePosts));
        setPostsPage(meta.current_page);
        setPostsLastPage(meta.last_page);
        setPostsTotal(meta.total);
      } catch (e) {
        const message = e instanceof ApiError ? e.message : 'Could not load community posts.';
        setError(message);
        if (!append) {
          setPosts([]);
        }
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    },
    [mergePostsIntoCache],
  );

  const refreshPosts = useCallback(async () => {
    await loadPage(1, false);
  }, [loadPage]);

  const loadMorePosts = useCallback(async () => {
    if (isLoadingMore || postsPage >= postsLastPage) return;
    await loadPage(postsPage + 1, true);
  }, [isLoadingMore, loadPage, postsLastPage, postsPage]);

  const setBrowseFilters = useCallback(
    (filters: PostBrowseFilters) => {
      if (postFiltersEqual(browseFiltersRef.current, filters)) {
        return;
      }
      browseFiltersRef.current = filters;
      setBrowseFiltersState(filters);
      void loadPage(1, false, filters);
    },
    [loadPage],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- bootstrap community feed from API
    void loadPage(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only initial fetch
  }, []);

  const createPost = useCallback(
    async (input: CreatePostInput) => {
      if (!session) {
        throw new ApiError('Sign in required', 401);
      }

      let image_url: string | undefined;
      if (input.imageUri) {
        if (input.imageUri.startsWith('http://') || input.imageUri.startsWith('https://')) {
          image_url = input.imageUri;
        } else {
          image_url = await communityApi.uploadPostImage(session, input.imageUri);
        }
      }

      const created = await communityApi.createPost(session, {
        title: input.title,
        body: input.body,
        category: input.category,
        image_url,
      });

      mergePostsIntoCache([created]);
      setPosts((prev) => [created, ...prev]);
      setPostsTotal((t) => t + 1);

      return created.id;
    },
    [mergePostsIntoCache, session],
  );

  const addComment = useCallback(
    async (input: AddCommentInput) => {
      if (!session) {
        throw new ApiError('Sign in required', 401);
      }

      const created = await communityApi.addPostComment(session, input.postId, input.body.trim());

      setCommentsByPost((prev) => {
        const list = prev[input.postId] ?? [];
        return { ...prev, [input.postId]: [...list, created] };
      });

      setPosts((prev) =>
        prev.map((post) =>
          post.id === input.postId
            ? { ...post, commentCount: (post.commentCount ?? 0) + 1 }
            : post,
        ),
      );
      setPostCache((prev) => {
        const post = prev[input.postId];
        if (!post) return prev;
        return {
          ...prev,
          [input.postId]: { ...post, commentCount: (post.commentCount ?? 0) + 1 },
        };
      });
    },
    [session],
  );

  const acceptAnswer = useCallback(
    async (postId: string, commentId: string, authorId: string) => {
      if (!session) return false;

      const post = postCache[postId] ?? posts.find((p) => p.id === postId);
      if (!post || post.authorId !== authorId) return false;

      try {
        const updated = await communityApi.acceptPostComment(session, postId, commentId);
        mergePostsIntoCache([updated]);
        setPosts((prev) => prev.map((item) => (item.id === postId ? updated : item)));
        return true;
      } catch {
        return false;
      }
    },
    [mergePostsIntoCache, postCache, posts, session],
  );

  const reportPost = useCallback(
    async (postId: string) => {
      if (!session) return;

      try {
        await communityApi.reportPostApi(session, postId);
        const patch = (post: CommunityPost) =>
          post.id === postId ? { ...post, reported: true } : post;
        setPosts((prev) => prev.map(patch));
        setPostCache((prev) => {
          const post = prev[postId];
          if (!post) return prev;
          return { ...prev, [postId]: { ...post, reported: true } };
        });
      } catch {
        // ignore
      }
    },
    [session],
  );

  const getCommentsForPost = useCallback(
    (postId: string) => {
      const list = commentsByPost[postId] ?? [];
      return [...list].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      );
    },
    [commentsByPost],
  );

  const ensureCommentsLoaded = useCallback(async (postId: string) => {
    try {
      const comments = await communityApi.fetchPostComments(postId);
      setCommentsByPost((prev) => ({ ...prev, [postId]: comments }));
      return comments;
    } catch {
      return [];
    }
  }, []);

  const getPost = useCallback(
    (id: string) => postCache[id] ?? posts.find((item) => item.id === id),
    [postCache, posts],
  );

  const fetchPostById = useCallback(
    async (id: string) => {
      try {
        const post = await communityApi.fetchPost(id);
        mergePostsIntoCache([post]);
        return post;
      } catch {
        return undefined;
      }
    },
    [mergePostsIntoCache],
  );

  const value = useMemo(
    () => ({
      posts,
      isLoading,
      isLoadingMore,
      error,
      postsTotal,
      postsPage,
      postsLastPage,
      browseFilters,
      setBrowseFilters,
      refreshPosts,
      loadMorePosts,
      createPost,
      addComment,
      acceptAnswer,
      reportPost,
      getCommentsForPost,
      ensureCommentsLoaded,
      getPost,
      fetchPostById,
    }),
    [
      acceptAnswer,
      addComment,
      browseFilters,
      createPost,
      ensureCommentsLoaded,
      error,
      fetchPostById,
      getCommentsForPost,
      getPost,
      isLoading,
      isLoadingMore,
      loadMorePosts,
      posts,
      postsLastPage,
      postsPage,
      postsTotal,
      refreshPosts,
      reportPost,
      setBrowseFilters,
    ],
  );

  return <CommunityContext.Provider value={value}>{children}</CommunityContext.Provider>;
}