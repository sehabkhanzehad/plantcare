import { apiFetch, apiUpload } from '@/lib/api-client';

import type { CommunityComment, CommunityPost, PostCategory } from '@/types/community';

type PaginatedMeta = {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
};

type PaginatedPostsResponse = {
  data: CommunityPost[];
  meta: PaginatedMeta;
};

type SinglePostResponse = {
  data: CommunityPost;
};

type PaginatedCommentsResponse = {
  data: CommunityComment[];
};

export type BrowsePostsParams = {
  page?: number;
  per_page?: number;
  q?: string;
  category?: PostCategory | 'All';
  resolution?: 'all' | 'solved' | 'open';
};

export async function fetchPosts(
  params: BrowsePostsParams = {},
): Promise<{ posts: CommunityPost[]; meta: PaginatedMeta }> {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.per_page) search.set('per_page', String(params.per_page));
  if (params.q) search.set('q', params.q);
  if (params.category && params.category !== 'All') search.set('category', params.category);
  if (params.resolution && params.resolution !== 'all') search.set('resolution', params.resolution);

  const qs = search.toString();
  const response = await apiFetch<PaginatedPostsResponse>(`/posts${qs ? `?${qs}` : ''}`);

  return { posts: response.data, meta: response.meta };
}

export async function fetchPost(id: string): Promise<CommunityPost> {
  const response = await apiFetch<SinglePostResponse>(`/posts/${id}`);

  return response.data;
}

export async function fetchPostComments(postId: string): Promise<CommunityComment[]> {
  const response = await apiFetch<PaginatedCommentsResponse>(`/posts/${postId}/comments`);

  return response.data;
}

export async function uploadPostImage(
  token: string,
  imageUri: string,
  fileName = 'post.jpg',
): Promise<string> {
  const form = new FormData();
  const fileType = imageUri.toLowerCase().includes('.png') ? 'image/png' : 'image/jpeg';
  form.append('image', {
    uri: imageUri,
    name: fileName,
    type: fileType,
  } as unknown as Blob);

  const result = await apiUpload<{ url: string }>('/post-images', form, { token });

  return result.url;
}

export type CreatePostPayload = {
  title: string;
  body: string;
  category: PostCategory;
  image_url?: string;
};

export async function createPost(token: string, payload: CreatePostPayload): Promise<CommunityPost> {
  const response = await apiFetch<SinglePostResponse>('/posts', {
    method: 'POST',
    token,
    body: payload,
  });

  return response.data;
}

export async function addPostComment(
  token: string,
  postId: string,
  body: string,
): Promise<CommunityComment> {
  const response = await apiFetch<{ data: CommunityComment }>(`/posts/${postId}/comments`, {
    method: 'POST',
    token,
    body: { body },
  });

  return response.data;
}

export async function acceptPostComment(
  token: string,
  postId: string,
  commentId: string,
): Promise<CommunityPost> {
  const response = await apiFetch<SinglePostResponse>(`/posts/${postId}/accept-comment`, {
    method: 'POST',
    token,
    body: { commentId },
  });

  return response.data;
}

export async function reportPostApi(token: string, postId: string): Promise<void> {
  await apiFetch<{ message: string }>(`/posts/${postId}/report`, {
    method: 'POST',
    token,
  });
}