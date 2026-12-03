import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { CartData, WishlistData } from '@/types/api';

interface CartContextValue {
  cart: CartData;
  wishlistItems: WishlistData['items'];
  wishlistIds: Set<string>;
  wishlistCount: number;
  isLoadingCart: boolean;
  refreshCart: () => Promise<void>;
  refreshWishlist: () => Promise<void>;
  setCartItemQuantity: (listingId: string, quantity: number) => Promise<CartData>;
  addToCart: (listingId: string, addQty?: number) => Promise<CartData>;
  removeFromCart: (listingId: string) => Promise<CartData>;
  clearCart: () => Promise<void>;
  toggleWishlist: (listingId: string) => Promise<{ saved: boolean; message: string }>;
}

const EMPTY_CART: CartData = {
  items: [],
  totalItems: 0,
  totalAmount: 0,
  currency: 'NGN',
};

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const canShop = user?.role === 'BUYER' || user?.role === 'CONSUMER';

  const [cart, setCart] = useState<CartData>(EMPTY_CART);
  const [wishlistItems, setWishlistItems] = useState<WishlistData['items']>([]);
  const [isLoadingCart, setIsLoadingCart] = useState(false);

  const refreshCart = useCallback(async () => {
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
  }, [canShop]);

  const refreshWishlist = useCallback(async () => {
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
  }, [canShop]);

  useEffect(() => {
    if (!canShop) {
      setCart(EMPTY_CART);
      setWishlistItems([]);
      return;
    }
    void Promise.all([refreshCart(), refreshWishlist()]);
  }, [canShop, refreshCart, refreshWishlist]);

  const setCartItemQuantity = useCallback(
    async (listingId: string, quantity: number): Promise<CartData> => {
      const res = await api.post<CartData>('/buyer/cart/items', {
        listingId,
        quantity: Math.max(1, Math.floor(quantity)),
      });
      const updated = res.data ?? EMPTY_CART;
      setCart(updated);
      return updated;
    },
    [],
  );

  const addToCart = useCallback(
    async (listingId: string, addQty = 1): Promise<CartData> => {
      const existing = cart.items.find((item) => item.listingId === listingId);
      const nextQty = (existing?.quantity ?? 0) + Math.max(1, Math.floor(addQty));
      return setCartItemQuantity(listingId, nextQty);
    },
    [cart.items, setCartItemQuantity],
  );

  const removeFromCart = useCallback(async (listingId: string): Promise<CartData> => {
    const res = await api.delete<CartData>(`/buyer/cart/items/${listingId}`);
    const updated = res.data ?? EMPTY_CART;
    setCart(updated);
    return updated;
  }, []);

  const clearCart = useCallback(async () => {
    await api.delete('/buyer/cart');
    setCart(EMPTY_CART);
  }, []);

  const toggleWishlist = useCallback(
    async (listingId: string): Promise<{ saved: boolean; message: string }> => {
      const res = await api.post<{ saved: boolean; message: string }>('/buyer/wishlist/toggle', {
        listingId,
      });
      await refreshWishlist();
      return res.data;
    },
    [refreshWishlist],
  );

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
      refreshCart,
      refreshWishlist,
      setCartItemQuantity,
      addToCart,
      removeFromCart,
      clearCart,
      toggleWishlist,
    }),
    [
      cart,
      wishlistItems,
      wishlistIds,
      isLoadingCart,
      refreshCart,
      refreshWishlist,
      setCartItemQuantity,
      addToCart,
      removeFromCart,
      clearCart,
      toggleWishlist,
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
