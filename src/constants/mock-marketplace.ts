/** @deprecated Use `@/types/marketplace` — kept for backward-compatible imports. */
export {
  ADMIN_DEMO_EMAIL,
  formatPrice,
  formatRelativeTime,
  LISTING_CATEGORIES,
  LISTING_CONDITIONS,
  PLANTCARE_STORE_ID,
  PLANTCARE_STORE_NAME,
  type ListingCategory,
  type ListingCondition,
  type ListingStatus,
  type MarketplaceCurrency,
  type MarketplaceListing,
  type MarketplaceOrder,
  type OrderStatus,
  type SellerType,
} from '@/types/marketplace';

/** No longer used at runtime — shop loads from API. */
export const SEED_MARKETPLACE_LISTINGS: import('@/types/marketplace').MarketplaceListing[] = [];
export const SEED_MARKETPLACE_ORDERS: import('@/types/marketplace').MarketplaceOrder[] = [];