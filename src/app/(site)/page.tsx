'use client';

import { useEffect, useState } from 'react';
import { subscribeToActiveProducts } from '@/features/products/api';
import { getCategories } from '@/features/categories/api';
import { CatalogView } from '@/components/CatalogView';
import type { Product } from '@/features/products/types';
import type { Category } from '@/features/categories/types';

export default function HomePage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCategories().then(setCategories);

    // Suscripción en tiempo real — se actualiza automáticamente cuando cambia stock o disponibilidad
    const unsub = subscribeToActiveProducts((p) => {
      setProducts(p);
      setLoading(false);
    });

    return unsub;
  }, []);

  return (
    <section id="productos" className="max-w-screen-xl mx-auto px-4 py-16">
      <div className="mb-10 flex items-end justify-between border-b border-border pb-6">
        <div>
          <h1 className="font-heading text-4xl sm:text-5xl text-soft-black">Colección</h1>
          <p className="mt-1 font-sans text-xs text-muted tracking-widest uppercase">
            {loading ? ' ' : `${products.length} ${products.length === 1 ? 'pieza' : 'piezas'}`}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="animate-pulse space-y-3">
              <div className="aspect-[3/4] bg-[#f0f0f0]" />
              <div className="h-3 bg-[#f0f0f0] w-3/4" />
              <div className="h-3 bg-[#f0f0f0] w-1/2" />
            </div>
          ))}
        </div>
      ) : (
        <CatalogView products={products} categories={categories} />
      )}
    </section>
  );
}
