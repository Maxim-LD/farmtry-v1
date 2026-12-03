import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ApiClientError, api } from '@/lib/api';
import { normalizeUserRole, useAuth } from '@/context/AuthContext';
import type {
  CartData,
  CartItem,
  Listing,
  SessionUser,
  WishlistData,
  WishlistItem,
} from '@/types/api';

export interface ListingSnapshot {
  id?: string;
  title: string;
  category?: string;
  unit?: string;
  pricePerUnit: number;
  quantityAvailable?: number;
  locationZone?: string;
  photoUrls?: string[];
  photoUrl?: string;
  status?: string;
}

interface CartContextValue {
  cart: CartData;
  wishlistItems: WishlistData['items'];
  wishlistIds: Set<string>;
  wishlistCount: number;
  isLoadingCart: boolean;
  isGuest: boolean;
  refreshCart: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
  setCartItemQuantity: (
    listingId: string,
    quantity: number,
    snapshot?: ListingSnapshot,
  ) => Promise<CartData>;
  addToCart: (
    listingId: string,
    addQty?: number,
    snapshot?: ListingSnapshot,
  ) => Promise<CartData>;
  removeFromCart: (listingId: string) => Promise<CartData>;
  clearCart: () => Promise<void>;
  toggleWishlist: (
    listingId: string,
    snapshot?: ListingSnapshot,
  ) => Promise<{ saved: boolean; message: string }>;
  clearWishlist: () => Promise<void>;
  syncGuestData: (
    overrideUser?: SessionUser | null,
  ) => Promise<{ cartSynced: number; wishlistSynced: number }>;
}

const EMPTY_CART: CartData = {
  items: [],
  totalItems: 0,
  totalAmount: 0,
  currency: 'NGN',
};

const GUEST_CART_KEY = 'farmtry_guest_cart_v1';
const GUEST_WISHLIST_KEY = 'farmtry_guest_wishlist_v1';

function buildCartData(items: CartItem[]): CartData {
  const cleanItems = items.map((it) => ({
    ...it,
    totalPrice: it.pricePerUnit * it.quantity,
  }));
  return {
    items: cleanItems,
    totalItems: cleanItems.reduce((sum, item) => sum + item.quantity, 0),
    totalAmount: cleanItems.reduce((sum, item) => sum + item.totalPrice, 0),
    currency: 'NGN',
  };
}

function readGuestCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CartItem[]) : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items: CartItem[]): void {
  try {
    if (items.length === 0) {
      localStorage.removeItem(GUEST_CART_KEY);
    } else {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function readGuestWishlist(): WishlistItem[] {
  try {
    const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WishlistItem[]) : [];
  } catch {
    return [];
  }
}

function writeGuestWishlist(items: WishlistItem[]): void {
  try {
    if (items.length === 0) {
      localStorage.removeItem(GUEST_WISHLIST_KEY);
    } else {
      localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function isShopperRole(user: SessionUser | null | undefined): boolean {
  if (!user) return false;
  const role = normalizeUserRole(user.role);
  return role === 'BUYER' || role === 'CONSUMER';
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, isLoading: isAuthLoading } = useAuth();
  const canShop = isShopperRole(user);

  const [cart, setCart] = useState<CartData>(() => buildCartData(readGuestCart()));
  const [wishlistItems, setWishlistItems] = useState<WishlistData['items']>(() =>
    readGuestWishlist(),
  );
  const [isLoadingCart, setIsLoadingCart] = useState(false);

  const syncPromiseRef = useRef<Promise<{ cartSynced: number; wishlistSynced: number }> | null>(
    null,
  );

  const refreshCart = useCallback(async () => {
    if (!user) {
      setCart(buildCartData(readGuestCart()));
      return;
    }
    if (!canShop) {
      setCart(EMPTY_CART);
      return;
    }
    setIsLoadingCart(true);
    try {
      const res = await api.get<CartData>('/buyer/cart');
      setCart(res.data ?? EMPTY_CART);
    } catch {
      // Keep current state on transient failure
    } finally {
      setIsLoadingCart(false);
    }
  }, [user, canShop]);

  const refreshWishlist = useCallback(async () => {
    if (!user) {
      setWishlistItems(readGuestWishlist());
      return;
    }
    if (!canShop) {
      setWishlistItems([]);
      return;
    }
    try {
      const res = await api.get<WishlistData>('/buyer/wishlist');
      setWishlistItems(res.data?.items ?? []);
    } catch {
      // Ignore transient errors
    }
  }, [user, canShop]);

  const syncGuestData = useCallback(
    async (
      overrideUser?: SessionUser | null,
    ): Promise<{ cartSynced: number; wishlistSynced: number }> => {
      const activeUser = overrideUser !== undefined ? overrideUser : user;
      if (!isShopperRole(activeUser)) {
        return { cartSynced: 0, wishlistSynced: 0 };
      }

      if (syncPromiseRef.current) {
        return syncPromiseRef.current;
      }

      const run = async () => {
        const guestCart = readGuestCart();
        const guestWishlist = readGuestWishlist();

        if (guestCart.length === 0 && guestWishlist.length === 0) {
          return { cartSynced: 0, wishlistSynced: 0 };
        }

        setIsLoadingCart(true);
        let cartSynced = 0;
        let wishlistSynced = 0;

        try {
          if (guestCart.length > 0) {
            const serverCartRes = await api.get<CartData>('/buyer/cart').catch(() => null);
            const serverItems = serverCartRes?.data?.items ?? [];

            for (const gItem of guestCart) {
              const existingServer = serverItems.find((s) => s.listingId === gItem.listingId);
              const rawTarget = (existingServer?.quantity ?? 0) + gItem.quantity;
              const maxAvail =
                existingServer?.quantityAvailable ?? gItem.quantityAvailable ?? rawTarget;
              const finalQty = maxAvail > 0 ? Math.min(maxAvail, Math.max(1, rawTarget)) : 0;

              if (finalQty > 0) {
                await api
                  .post<CartData>('/buyer/cart/items', {
                    listingId: gItem.listingId,
                    quantity: finalQty,
                  })
                  .then(() => {
                    cartSynced += 1;
                  })
                  .catch(() => {});
              }
            }
            writeGuestCart([]);
          }

          if (guestWishlist.length > 0) {
            const serverWishRes = await api.get<WishlistData>('/buyer/wishlist').catch(() => null);
            const serverSavedIds = new Set((serverWishRes?.data?.items ?? []).map((w) => w.id));

            for (const wItem of guestWishlist) {
              if (!serverSavedIds.has(wItem.id)) {
                await api
                  .post('/buyer/wishlist/toggle', { listingId: wItem.id })
                  .then(() => {
                    wishlistSynced += 1;
                  })
                  .catch(() => {});
              }
            }
            writeGuestWishlist([]);
          }

          const [finalCartRes, finalWishRes] = await Promise.all([
            api.get<CartData>('/buyer/cart').catch(() => null),
            api.get<WishlistData>('/buyer/wishlist').catch(() => null),
          ]);
          if (finalCartRes?.data) setCart(finalCartRes.data);
          if (finalWishRes?.data?.items) setWishlistItems(finalWishRes.data.items);
        } finally {
          setIsLoadingCart(false);
          syncPromiseRef.current = null;
        }

        return { cartSynced, wishlistSynced };
      };

      const promise = run();
      syncPromiseRef.current = promise;
      return promise;
    },
    [user],
  );

  useEffect(() => {
    if (isAuthLoading) return;

    if (!user) {
      setCart(buildCartData(readGuestCart()));
      setWishlistItems(readGuestWishlist());
      return;
    }

    if (!canShop) {
      setCart(EMPTY_CART);
      setWishlistItems([]);
      return;
    }

    void (async () => {
      await syncGuestData(user);
      await Promise.all([refreshCart(), refreshWishlist()]);
    })();
  }, [isAuthLoading, user, canShop, syncGuestData, refreshCart, refreshWishlist]);

  const assertShopperOrGuest = useCallback(() => {
    if (user && !canShop) {
      throw new ApiClientError(
        'Switch to a Consumer or Buyer account to save cart and wishlist items.',
        403,
        'FORBIDDEN',
      );
    }
  }, [user, canShop]);

  const resolveSnapshot = useCallback(
    async (listingId: string, snapshot?: ListingSnapshot): Promise<ListingSnapshot> => {
      if (snapshot && snapshot.title) return snapshot;
      const res = await api.get<Listing>(`/marketplace/listings/${listingId}`);
      return res.data;
    },
    [],
  );

  const setCartItemQuantity = useCallback(
    async (
      listingId: string,
      quantity: number,
      snapshot?: ListingSnapshot,
    ): Promise<CartData> => {
      assertShopperOrGuest();
      const targetQty = Math.max(1, Math.floor(quantity));

      if (!user) {
        const current = readGuestCart();
        const existingIndex = current.findIndex((it) => it.listingId === listingId);
        const existingItem = existingIndex > -1 ? current[existingIndex] : undefined;

        let resolved: ListingSnapshot | undefined = snapshot;
        if (!resolved && existingItem) {
          resolved = {
            id: existingItem.listingId,
            title: existingItem.title,
            category: existingItem.category,
            unit: existingItem.unit,
            pricePerUnit: existingItem.pricePerUnit,
            quantityAvailable: existingItem.quantityAvailable,
            photoUrl: existingItem.photoUrl,
          };
        }
        const meta = await resolveSnapshot(listingId, resolved);
        const available = meta.quantityAvailable ?? existingItem?.quantityAvailable ?? targetQty;

        if (available <= 0 || meta.status === 'out_of_stock') {
          throw new ApiClientError('This item is currently out of stock.', 400, 'OUT_OF_STOCK');
        }
        if (targetQty > available) {
          throw new ApiClientError(
            `Requested quantity exceeds available stock (${available} ${meta.unit || 'kg'}).`,
            400,
            'INSUFFICIENT_STOCK',
          );
        }

        const nextItem: CartItem = {
          listingId,
          title: meta.title,
          category: meta.category || 'Produce',
          unit: meta.unit || 'kg',
          pricePerUnit: meta.pricePerUnit,
          quantity: targetQty,
          totalPrice: meta.pricePerUnit * targetQty,
          quantityAvailable: available,
          photoUrl: meta.photoUrl ?? meta.photoUrls?.[0],
        };

        const nextItems = [...current];
        if (existingIndex > -1) nextItems[existingIndex] = nextItem;
        else nextItems.push(nextItem);

        writeGuestCart(nextItems);
        const updated = buildCartData(nextItems);
        setCart(updated);
        return updated;
      }

      const res = await api.post<CartData>('/buyer/cart/items', {
        listingId,
        quantity: targetQty,
      });
      const updated = res.data ?? EMPTY_CART;
      setCart(updated);
      return updated;
    },
    [user, assertShopperOrGuest, resolveSnapshot],
  );

  const addToCart = useCallback(
    async (
      listingId: string,
      addQty = 1,
      snapshot?: ListingSnapshot,
    ): Promise<CartData> => {
      const existing = cart.items.find((item) => item.listingId === listingId);
      const nextQty = (existing?.quantity ?? 0) + Math.max(1, Math.floor(addQty));
      return setCartItemQuantity(listingId, nextQty, snapshot);
    },
    [cart.items, setCartItemQuantity],
  );

  const removeFromCart = useCallback(
    async (listingId: string): Promise<CartData> => {
      assertShopperOrGuest();

      if (!user) {
        const nextItems = readGuestCart().filter((item) => item.listingId !== listingId);
        writeGuestCart(nextItems);
        const updated = buildCartData(nextItems);
        setCart(updated);
        return updated;
      }

      const res = await api.delete<CartData>(`/buyer/cart/items/${listingId}`);
      const updated = res.data ?? EMPTY_CART;
      setCart(updated);
      return updated;
    },
    [user, assertShopperOrGuest],
  );

  const clearCart = useCallback(async () => {
    assertShopperOrGuest();

    if (!user) {
      writeGuestCart([]);
      setCart(EMPTY_CART);
      return;
    }

    await api.delete('/buyer/cart');
    setCart(EMPTY_CART);
  }, [user, assertShopperOrGuest]);

  const toggleWishlist = useCallback(
    async (
      listingId: string,
      snapshot?: ListingSnapshot,
    ): Promise<{ saved: boolean; message: string }> => {
      assertShopperOrGuest();

      if (!user) {
        const current = readGuestWishlist();
        const existsIdx = current.findIndex((item) => item.id === listingId);

        if (existsIdx > -1) {
          const next = current.filter((item) => item.id !== listingId);
          writeGuestWishlist(next);
          setWishlistItems(next);
          return { saved: false, message: 'Item removed from wishlist.' };
        }

        const meta = await resolveSnapshot(listingId, snapshot);
        const newEntry: WishlistItem = {
          id: listingId,
          title: meta.title,
          category: meta.category || 'Produce',
          unit: meta.unit || 'kg',
          pricePerUnit: meta.pricePerUnit,
          quantityAvailable: meta.quantityAvailable ?? 0,
          locationZone: meta.locationZone || 'Regional Hub',
          photoUrls: meta.photoUrls ?? (meta.photoUrl ? [meta.photoUrl] : []),
          status: meta.status || 'active',
        };
        const next = [newEntry, ...current];
        writeGuestWishlist(next);
        setWishlistItems(next);
        return { saved: true, message: 'Item saved to wishlist.' };
      }

      const res = await api.post<{ saved: boolean; message: string }>('/buyer/wishlist/toggle', {
        listingId,
      });
      await refreshWishlist();
      return res.data;
    },
    [user, assertShopperOrGuest, resolveSnapshot, refreshWishlist],
  );

  const clearWishlist = useCallback(async () => {
    assertShopperOrGuest();

    if (!user) {
      writeGuestWishlist([]);
      setWishlistItems([]);
      return;
    }

    await Promise.all(
      wishlistItems.map((item) => api.post('/buyer/wishlist/toggle', { listingId: item.id })),
    );
    await refreshWishlist();
  }, [user, assertShopperOrGuest, wishlistItems, refreshWishlist]);

  const wishlistIds = useMemo(
    () => new Set(wishlistItems.map((item) => item.id)),
    [wishlistItems],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      wishlistItems,
      wishlistIds,
      wishlistCount: wishlistItems.length,
      isLoadingCart,
      isGuest: !user,
      refreshCart,
      refreshWishlist,
      setCartItemQuantity,
      addToCart,
      removeFromCart,
      clearCart,
      toggleWishlist,
      clearWishlist,
      syncGuestData,
    }),
    [
      cart,
      wishlistItems,
      wishlistIds,
      isLoadingCart,
      user,
      refreshCart,
      refreshWishlist,
      setCartItemQuantity,
      addToCart,
      removeFromCart,
      clearCart,
      toggleWishlist,
      clearWishlist,
      syncGuestData,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
