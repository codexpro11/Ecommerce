import { useCallback, useState } from 'react';
import { readStored, writeStored } from '../lib/storage';

const KEY = 'myOrders';

/** Orders placed from this browser: [{ orderId, email }], newest first. Details come from the server. */
export function useMyOrders() {
  const [myOrders, setMyOrders] = useState(() => readStored(KEY, []));
  const clear = useCallback(() => {
    writeStored(KEY, []);
    setMyOrders([]);
  }, []);
  return { myOrders, clear };
}

export function rememberOrder(orderId, email) {
  const others = readStored(KEY, []).filter((order) => order.orderId !== orderId);
  writeStored(KEY, [{ orderId, email }, ...others]);
}
