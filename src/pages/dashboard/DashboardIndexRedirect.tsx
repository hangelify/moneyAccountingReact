import type { ReactElement } from 'react';
import { Navigate, useLocation } from 'react-router-dom';

const SPENDING_SEARCH_KEYS = [
  'period',
  'anchor',
  'from',
  'to',
  'category',
] as const;

export function DashboardIndexRedirect(): ReactElement {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const hasSpendingKey = SPENDING_SEARCH_KEYS.some((k) => params.has(k));
  return (
    <Navigate
      replace
      to={`/dashboard/${hasSpendingKey ? 'spending' : 'limits'}${search}`}
    />
  );
}
