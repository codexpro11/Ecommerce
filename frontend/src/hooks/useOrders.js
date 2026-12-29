import { useEffect, useState } from 'react';
import { lookUpOrder } from '../api/client';

/**
 * Loads the current details of [{ orderId, email }] from the server.
 * An order that cannot be found or loaded has `order: null`.
 */
export function useOrders(references) {
  const key = JSON.stringify(references);
  const [loaded, setLoaded] = useState({ key: null, orders: [] });

  useEffect(() => {
    let current = true;
    const wanted = JSON.parse(key);
    Promise.all(
      wanted.map((reference) =>
        lookUpOrder(reference.orderId, reference.email)
          .catch(() => null)
          .then((order) => ({ ...reference, order }))
      )
    ).then((orders) => current && setLoaded({ key, orders }));
    return () => {
      current = false;
    };
  }, [key]);

  return { loading: loaded.key !== key, orders: loaded.key === key ? loaded.orders : [] };
}
