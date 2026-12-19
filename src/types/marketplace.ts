export type MarketplaceCurrency = 'BDT' | 'USD';

export type ListingCategory = 'Indoor' | 'Outdoor' | 'Seeds' | 'Pots' | 'Tools';

export type ListingCondition = 'Healthy' | 'Needs care' | 'New';

export type ListingStatus = 'active' | 'sold' | 'removed';

export type SellerType = 'user' | 'store';

export type MarketplaceListing = {
  id: string;
  title: string;
  description: string;
  price: number;
  currency: MarketplaceCurrency;
  category: ListingCategory;
  condition: ListingCondition;
  imageUris: string[];
  sellerId: string;
  sellerName: string;
  sellerType: SellerType;
  isOfficialStore: boolean;
  plantId?: string;
  quantity: number;
  status: ListingStatus;
  createdAt: string;
  updatedAt: string;
};

export type OrderStatus = 'placed' | 'cancelled';

export type MarketplaceOrder = {
  id: string;
  listingId: string;
  title: string;
  price: number;
  currency: MarketplaceCurrency;
  imageUri?: string;
  sellerName: string;
  buyerId: string;
  buyerName: string;
  buyerEmail: string;
  status: OrderStatus;
  placedAt: string;
};

export const LISTING_CATEGORIES: ListingCategory[] = [
  'Indoor',
  'Outdoor',
  'Seeds',
  'Pots',
  'Tools',
];

export const LISTING_CONDITIONS: ListingCondition[] = ['Healthy', 'Needs care', 'New'];

export const PLANTCARE_STORE_ID = 'plantcare-store';
export const PLANTCARE_STORE_NAME = 'PlantCare Store';
export const ADMIN_DEMO_EMAIL = 'admin@plantcare.app';

export function formatPrice(price: number, currency: MarketplaceCurrency) {
  if (currency === 'BDT') {
    return `৳${price.toLocaleString()}`;
  }
  return `$${price.toLocaleString()}`;
}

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