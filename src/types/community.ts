export type PostCategory = 'Problem' | 'Tip' | 'Question';

export type CommunityPost = {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  body: string;
  category: PostCategory;
  imageUri?: string;
  acceptedAnswerId?: string;
  acceptedAnswerPreview?: string;
  commentCount?: number;
  likes?: string[];
  createdAt: string;
  reported?: boolean;
};

export type CommunityComment = {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
};

export const POST_CATEGORIES: PostCategory[] = ['Problem', 'Tip', 'Question'];

export function formatRelativeTime(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}