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

import { PLANTCARE_STORE_ID } from '@/types/marketplace';
import { useSession } from '@/context/auth';
import { ApiError } from '@/lib/api-client';
import * as shopApi from '@/services/shop-api';

import type {
  ListingCategory,
  MarketplaceListing,
  MarketplaceOrder,
  SellerType,
} from '@/types/marketplace';

export type {
  ListingCategory,
  ListingCondition,
  ListingStatus,
  MarketplaceCurrency,
  MarketplaceListing,
  MarketplaceOrder,
  SellerType,
} from '@/types/marketplace';

export type CreateListingInput = {
  title: string;
  description: string;
  price: number;
  currency?: MarketplaceListing['currency'];
  category: ListingCategory;
  condition: MarketplaceListing['condition'];
  imageUris: string[];
  sellerId: string;
  sellerName: string;
  sellerType: SellerType;
  isOfficialStore: boolean;
  plantId?: string;
  quantity?: number;
};

export type UpdateListingInput = Partial<
  Pick<
    MarketplaceListing,
    | 'title'
    | 'description'
    | 'price'
    | 'currency'
    | 'category'
    | 'condition'
    | 'imageUris'
    | 'quantity'
    | 'status'
  >
>;

export type PurchaseBuyer = {
  id: string;
  name: string;
  email: string;
};

export type PurchaseResult = { ok: true; orderId: string } | { ok: false; error: string };

export type BrowseFilters = {
  q?: string;
  category?: ListingCategory | 'All';
  seller?: 'all' | 'store' | 'users';
};

type MarketplaceContextValue = {
  listings: MarketplaceListing[];
  orders: MarketplaceOrder[];
  isLoading: boolean;
  isLoadingMore: boolean;
  error: string | null;
  listingsTotal: number;
  listingsPage: number;
  listingsLastPage: number;
  browseFilters: BrowseFilters;
  setBrowseFilters: (filters: BrowseFilters) => void;
  refreshListings: () => Promise<void>;
  loadMoreListings: () => Promise<void>;
  createListing: (input: CreateListingInput) => Promise<string>;
  updateListing: (id: string, input: UpdateListingInput, actorId: string, isAdmin: boolean) => Promise<boolean>;
  removeListing: (id: string, actorId: string, isAdmin: boolean) => Promise<boolean>;
  purchaseListing: (listingId: string, buyer: PurchaseBuyer) => Promise<PurchaseResult>;
  getListing: (id: string) => MarketplaceListing | undefined;
  fetchListingById: (id: string) => Promise<MarketplaceListing | undefined>;
  getOrdersForBuyer: (buyerId: string) => MarketplaceOrder[];
  getListingsForSeller: (sellerId: string) => MarketplaceListing[];
  refreshOrders: () => Promise<void>;
  refreshMyListings: () => Promise<void>;
};

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

function listingFiltersEqual(a: BrowseFilters, b: BrowseFilters): boolean {
  return a.q === b.q && a.category === b.category && (a.seller ?? 'all') === (b.seller ?? 'all');
}

export function useMarketplace() {
  const value = useContext(MarketplaceContext);
  if (!value) {
    throw new Error('useMarketplace must be wrapped in a <MarketplaceProvider />');
  }
  return value;
}

export function MarketplaceProvider({ children }: PropsWithChildren) {
  const { session } = useSession();
  const [listings, setListings] = useState<MarketplaceListing[]>([]);
  const [listingCache, setListingCache] = useState<Record<string, MarketplaceListing>>({});
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [myListings, setMyListings] = useState<MarketplaceListing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listingsPage, setListingsPage] = useState(1);
  const [listingsLastPage, setListingsLastPage] = useState(1);
  const [listingsTotal, setListingsTotal] = useState(0);
  const [browseFilters, setBrowseFiltersState] = useState<BrowseFilters>({
    category: 'All',
    seller: 'all',
  });
  const browseFiltersRef = useRef(browseFilters);
  browseFiltersRef.current = browseFilters;

  const mergeIntoCache = useCallback((items: MarketplaceListing[]) => {
    setListingCache((prev) => {
      const next = { ...prev };
      for (const item of items) {
        next[item.id] = item;
      }
      return next;
    });
  }, []);

  const loadPage = useCallback(
    async (page: number, append: boolean, filters?: BrowseFilters) => {
      const activeFilters = filters ?? browseFiltersRef.current;
      try {
        if (append) {
          setIsLoadingMore(true);
        } else {
          setIsLoading(true);
        }
        setError(null);

        const { listings: pageListings, meta } = await shopApi.fetchListings({
          page,
          per_page: 24,
          q: activeFilters.q,
          category: activeFilters.category,
          seller: activeFilters.seller,
        });

        mergeIntoCache(pageListings);
        setListings((prev) => (append ? [...prev, ...pageListings] : pageListings));
        setListingsPage(meta.current_page);
        setListingsLastPage(meta.last_page);
        setListingsTotal(meta.total);
      } catch (e) {
        const message = e instanceof ApiError ? e.message : 'Could not load shop listings.';
        setError(message);
        if (!append) {
          setListings([]);
        }
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    },
    [mergeIntoCache],
  );

  const refreshListings = useCallback(async () => {
    await loadPage(1, false);
  }, [loadPage]);

  const loadMoreListings = useCallback(async () => {
    if (isLoadingMore || listingsPage >= listingsLastPage) return;
    await loadPage(listingsPage + 1, true);
  }, [isLoadingMore, listingsLastPage, listingsPage, loadPage]);

  const setBrowseFilters = useCallback(
    (filters: BrowseFilters) => {
      if (listingFiltersEqual(browseFiltersRef.current, filters)) {
        return;
      }
      browseFiltersRef.current = filters;
      setBrowseFiltersState(filters);
      void loadPage(1, false, filters);
    },
    [loadPage],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- bootstrap shop catalog from API
    void loadPage(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only initial fetch
  }, []);

  const refreshOrders = useCallback(async () => {
    if (!session) {
      setOrders([]);
      return;
    }
    try {
      const next = await shopApi.fetchMyOrders(session);
      setOrders(next);
    } catch {
      setOrders([]);
    }
  }, [session]);

  const refreshMyListings = useCallback(async () => {
    if (!session) {
      setMyListings([]);
      return;
    }
    try {
      const next = await shopApi.fetchMyListings(session);
      setMyListings(next);
      mergeIntoCache(next);
    } catch {
      setMyListings([]);
    }
  }, [mergeIntoCache, session]);


  const createListing = useCallback(
    async (input: CreateListingInput) => {
      if (!session) {
        throw new ApiError('Sign in required', 401);
      }

      const image_urls: string[] = [];
      for (const uri of input.imageUris) {
        if (uri.startsWith('http://') || uri.startsWith('https://')) {
          image_urls.push(uri);
        } else {
          image_urls.push(await shopApi.uploadListingImage(session, uri));
        }
      }

      const created = await shopApi.createListing(session, {
        title: input.title.trim(),
        description: input.description.trim(),
        price: Math.round(input.price),
        currency: input.currency ?? 'BDT',
        category: input.category,
        condition: input.condition,
        quantity: input.quantity,
        image_urls,
        plant_id: input.plantId?.trim() || undefined,
        is_official_store: input.isOfficialStore,
      });

      mergeIntoCache([created]);
      setListings((prev) => [created, ...prev]);
      setListingsTotal((t) => t + 1);
      await refreshMyListings();

      return created.id;
    },
    [mergeIntoCache, refreshMyListings, session],
  );

  const updateListing = useCallback(
    async (id: string, input: UpdateListingInput, _actorId: string, _isAdmin: boolean) => {
      if (!session) return false;

      try {
        let image_urls: string[] | undefined;
        if (input.imageUris) {
          image_urls = [];
          for (const uri of input.imageUris) {
            if (uri.startsWith('http://') || uri.startsWith('https://')) {
              image_urls.push(uri);
            } else {
              image_urls.push(await shopApi.uploadListingImage(session, uri));
            }
          }
        }

        const updated = await shopApi.updateListing(session, id, {
          title: input.title,
          description: input.description,
          price: input.price,
          currency: input.currency,
          category: input.category,
          condition: input.condition,
          quantity: input.quantity,
          status: input.status,
          image_urls,
        });

        mergeIntoCache([updated]);
        setListings((prev) => prev.map((item) => (item.id === id ? updated : item)));
        await refreshMyListings();

        return true;
      } catch {
        return false;
      }
    },
    [mergeIntoCache, refreshMyListings, session],
  );

  const removeListing = useCallback(
    async (id: string, _actorId: string, _isAdmin: boolean) => {
      if (!session) return false;

      try {
        await shopApi.removeListing(session, id);
        setListings((prev) => prev.filter((item) => item.id !== id));
        setListingsTotal((t) => Math.max(0, t - 1));
        await refreshMyListings();

        return true;
      } catch {
        return false;
      }
    },
    [refreshMyListings, session],
  );

  const purchaseListing = useCallback(
    async (listingId: string, buyer: PurchaseBuyer): Promise<PurchaseResult> => {
      if (!session) {
        return { ok: false, error: 'Sign in required.' };
      }

      try {
        const result = await shopApi.purchaseListingApi(session, listingId);
        const refreshed = await shopApi.fetchListing(listingId);
        mergeIntoCache([refreshed]);
        setListings((prev) => prev.map((item) => (item.id === listingId ? refreshed : item)));
        await refreshOrders();

        void buyer;

        return { ok: true, orderId: result.orderId };
      } catch (e) {
        const message = e instanceof ApiError ? e.message : 'Could not complete purchase.';

        return { ok: false, error: message };
      }
    },
    [mergeIntoCache, refreshOrders, session],
  );

  const getListing = useCallback(
    (id: string) => listingCache[id] ?? listings.find((item) => item.id === id),
    [listingCache, listings],
  );

  const fetchListingById = useCallback(
    async (id: string) => {
      try {
        const listing = await shopApi.fetchListing(id);
        mergeIntoCache([listing]);
        return listing;
      } catch {
        return undefined;
      }
    },
    [mergeIntoCache],
  );

  const getOrdersForBuyer = useCallback(
    (buyerId: string) =>
      orders
        .filter((order) => order.buyerId === buyerId)
        .sort((a, b) => new Date(b.placedAt).getTime() - new Date(a.placedAt).getTime()),
    [orders],
  );

  const getListingsForSeller = useCallback(
    (sellerId: string) => {
      const source = myListings.length > 0 ? myListings : listings;

      return source
        .filter(
          (listing) =>
            listing.status !== 'removed' &&
            (listing.sellerId === sellerId ||
              (sellerId === PLANTCARE_STORE_ID && listing.isOfficialStore)),
        )
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    },
    [listings, myListings],
  );

  const value = useMemo(
    () => ({
      listings,
      orders,
      isLoading,
      isLoadingMore,
      error,
      listingsTotal,
      listingsPage,
      listingsLastPage,
      browseFilters,
      setBrowseFilters,
      refreshListings,
      loadMoreListings,
      createListing,
      updateListing,
      removeListing,
      purchaseListing,
      getListing,
      fetchListingById,
      getOrdersForBuyer,
      getListingsForSeller,
      refreshOrders,
      refreshMyListings,
    }),
    [
      browseFilters,
      createListing,
      error,
      fetchListingById,
      getListing,
      getListingsForSeller,
      getOrdersForBuyer,
      isLoading,
      isLoadingMore,
      listings,
      listingsLastPage,
      listingsPage,
      listingsTotal,
      loadMoreListings,
      orders,
      purchaseListing,
      refreshListings,
      removeListing,
      refreshMyListings,
      refreshOrders,
      setBrowseFilters,
      updateListing,
    ],
  );

  return <MarketplaceContext.Provider value={value}>{children}</MarketplaceContext.Provider>;
}