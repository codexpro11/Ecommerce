import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { readStored, writeStored } from '../lib/storage';
import { CartContext } from './contexts';

const KEY = 'cart';

function cartReducer(state, action) {
  switch (action.type) {
    case 'ADD': {
      const existing = state.find((i) => i.productId === action.item.productId);
      if (existing) {
        return state.map((i) =>
          i.productId === action.item.productId
            ? { ...i, quantity: i.quantity + (action.item.quantity || 1) }
            : i
        );
      }
      return [...state, { ...action.item, quantity: action.item.quantity || 1 }];
    }
    case 'REMOVE':
      return state.filter((i) => i.productId !== action.productId);
    case 'SET_QUANTITY': {
      if (action.quantity < 1) return state.filter((i) => i.productId !== action.productId);
      return state.map((i) =>
        i.productId === action.productId ? { ...i, quantity: action.quantity } : i
      );
    }
    case 'CLEAR':
      return [];
    default:
      return state;
  }
}

export function CartProvider({ children }) {
  const [cart, dispatch] = useReducer(cartReducer, null, () => {
    const saved = readStored(KEY, []);
    return Array.isArray(saved) ? saved : [];
  });
  const [isOpen, setIsOpen] = useState(false);
  const [lastAdded, setLastAdded] = useState(null);

  useEffect(() => writeStored(KEY, cart), [cart]);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const addItem = useCallback((item) => {
    dispatch({ type: 'ADD', item });
    setLastAdded({ name: item.productName, at: Date.now() });
  }, []);

  const value = useMemo(
    () => ({ cart, dispatch, addItem, isOpen, open, close, lastAdded }),
    [cart, addItem, isOpen, open, close, lastAdded]
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
