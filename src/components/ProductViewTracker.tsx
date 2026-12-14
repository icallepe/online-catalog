'use client';

import { useEffect } from 'react';
import type { Product } from '@/features/products/types';
import { trackViewItem } from '@/lib/analytics';

export function ProductViewTracker({ product }: { product: Product }) {
  useEffect(() => {
    trackViewItem(product);
  }, [product]);
  return null;
}
