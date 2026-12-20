import { apiFetch, apiUpload } from '@/lib/api-client';
import { reactNativeImageFormFile } from '@/lib/rn-image-upload';

import type {
  ListingCategory,
  ListingCondition,
  MarketplaceListing,
  MarketplaceOrder,
} from '@/types/marketplace';

type PaginatedMeta = {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
};

type PaginatedListingsResponse = {
  data: MarketplaceListing[];
  meta: PaginatedMeta;
};

type SingleListingResponse = {
  data: MarketplaceListing;
};

type PaginatedOrdersResponse = {
  data: MarketplaceOrder[];
};

export type BrowseListingsParams = {
  page?: number;
  per_page?: number;
  q?: string;
  category?: ListingCategory | 'All';
  seller?: 'all' | 'store' | 'users';
};

export async function fetchListings(
  params: BrowseListingsParams = {},
): Promise<{ listings: MarketplaceListing[]; meta: PaginatedMeta }> {
  const search = new URLSearchParams();
  if (params.page) search.set('page', String(params.page));
  if (params.per_page) search.set('per_page', String(params.per_page));
  if (params.q) search.set('q', params.q);
  if (params.category && params.category !== 'All') search.set('category', params.category);
  if (params.seller && params.seller !== 'all') search.set('seller', params.seller);

  const qs = search.toString();
  const response = await apiFetch<PaginatedListingsResponse>(`/listings${qs ? `?${qs}` : ''}`);

  return { listings: response.data, meta: response.meta };
}

export async function fetchListing(id: string): Promise<MarketplaceListing> {
  const response = await apiFetch<SingleListingResponse>(`/listings/${id}`);

  return response.data;
}

export async function uploadListingImage(
  token: string,
  imageUri: string,
  fileName = 'listing.jpg',
): Promise<string> {
  const form = new FormData();
  form.append('image', reactNativeImageFormFile(imageUri, fileName));

  const result = await apiUpload<{ url: string }>('/listing-images', form, { token });

  return result.url;
}

export type CreateListingPayload = {
  title: string;
  description: string;
  price: number;
  currency?: string;
  category: ListingCategory;
  condition: ListingCondition;
  quantity?: number;
  image_urls: string[];
  plant_id?: string;
  is_official_store?: boolean;
};

export async function createListing(
  token: string,
  payload: CreateListingPayload,
): Promise<MarketplaceListing> {
  const response = await apiFetch<SingleListingResponse>('/listings', {
    method: 'POST',
    token,
    body: {
      ...payload,
      price: Math.round(payload.price),
      plant_id: payload.plant_id?.trim() ? payload.plant_id : undefined,
    },
  });

  return response.data;
}

export async function updateListing(
  token: string,
  id: string,
  payload: Partial<CreateListingPayload> & { status?: string },
): Promise<MarketplaceListing> {
  const response = await apiFetch<SingleListingResponse>(`/listings/${id}`, {
    method: 'PATCH',
    token,
    body: payload,
  });

  return response.data;
}

export async function removeListing(token: string, id: string): Promise<void> {
  await apiFetch<{ message: string }>(`/listings/${id}`, {
    method: 'DELETE',
    token,
  });
}

export async function purchaseListingApi(
  token: string,
  listingId: string,
): Promise<{ orderId: string; order: MarketplaceOrder }> {
  return apiFetch<{ orderId: string; order: MarketplaceOrder }>(
    `/listings/${listingId}/purchase`,
    {
      method: 'POST',
      token,
    },
  );
}

export async function fetchMyListings(token: string): Promise<MarketplaceListing[]> {
  const response = await apiFetch<PaginatedListingsResponse>('/me/listings', { token });

  return response.data;
}

export async function fetchMyOrders(token: string): Promise<MarketplaceOrder[]> {
  const response = await apiFetch<PaginatedOrdersResponse>('/me/orders', { token });

  return response.data;
}