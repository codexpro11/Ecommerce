import { createContext, useContext } from 'react';

export const CatalogueContext = createContext(null);
export const CartContext = createContext(null);
export const WishlistContext = createContext(null);
export const ChatContext = createContext(null);

function useRequired(context, name) {
  const value = useContext(context);
  if (!value) throw new Error(`${name} must be used within its provider`);
  return value;
}

/** { status: 'loading' | 'ready' | 'error', products, byId, categories, bestSellers, trending, reload } */
export const useCatalogue = () => useRequired(CatalogueContext, 'useCatalogue');
/** { cart, dispatch, addItem, isOpen, open, close, lastAdded } */
export const useCart = () => useRequired(CartContext, 'useCart');
/** { status, items, has, toggle } */
export const useWishlist = () => useRequired(WishlistContext, 'useWishlist');
/** { isOpen, draft, open, close } */
export const useChat = () => useRequired(ChatContext, 'useChat');
