export type {
  CommunityComment,
  CommunityPost,
  PostCategory,
} from '@/types/community';

export { formatRelativeTime, POST_CATEGORIES } from '@/types/community';

export const SEED_COMMUNITY_POSTS: import('@/types/community').CommunityPost[] = [];
export const SEED_COMMUNITY_COMMENTS: import('@/types/community').CommunityComment[] = [];