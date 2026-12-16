'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getProductBySlug } from '@/features/products/api';
import { getCategories } from '@/features/categories/api';
import { ImageStack } from '@/components/ImageStack';
import { ImageCarousel } from '@/components/ImageCarousel';
import { ContactButtons } from '@/components/ContactButtons';
import { ProductAccordion } from '@/components/ProductAccordion';
import { ProductViewTracker } from '@/components/ProductViewTracker';
import type { Product } from '@/features/products/types';
import type { Category } from '@/features/categories/types';

function formatPrice(price: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(price);
}

export function ProductDetailView({
  product,
  category,
}: {
  product: Product;
  category: Category | undefined;
}) {
  const accordionItems = [
    { title: 'Descripción', content: product.description },
    ...(product.composicion ? [{ title: 'Composición', content: product.composicion }] : []),
    ...(product.cuidado && product.cuidado.length > 0
      ? [{ title: 'Cuidado', content: product.cuidado }]
      : []),
    {
      title: 'Consultas y disponibilidad',
      content:
        'Para conocer disponibilidad y métodos de pago, contáctanos directamente por WhatsApp. Respondemos en menos de 24 horas.',
    },
  ];

  return (
    <div>
      <ProductViewTracker product={product} />
      <nav
        aria-label="Ruta de navegación"
        className="max-w-screen-xl mx-auto px-4 py-4 font-sans text-xs text-muted uppercase tracking-widest flex items-center gap-2"
      >
        <Link href="/" className="hover:text-terracotta transition-colors">
          Catálogo
        </Link>
        {category && (
          <>
            <span>/</span>
            <span>{category.name}</span>
          </>
        )}
      </nav>

      <div className="flex flex-col md:flex-row">
        <div className="w-full md:w-[62%] bg-[#F0F0F0]">
          <div className="md:hidden">
            <ImageCarousel images={product.images} productName={product.name} />
          </div>
          <div className="hidden md:block">
            <ImageStack images={product.images} productName={product.name} />
          </div>
        </div>

        <div className="w-full md:w-[38%] px-4 md:px-8 py-6 md:py-0">
          <div className="md:sticky md:top-16 flex flex-col gap-5 py-4 md:py-8">
            {product.badge && (
              <span className="font-sans text-xs uppercase tracking-widest text-terracotta">
                {product.badge}
              </span>
            )}
            {product.sku && (
              <p className="font-sans text-xs text-muted tracking-widest uppercase">
                {product.sku}
              </p>
            )}
            <h1 className="font-heading text-2xl sm:text-3xl text-soft-black leading-snug uppercase tracking-wide">
              {product.name}
            </h1>
            {product.price !== undefined && (
              <div className="flex flex-col gap-1">
                <p className="font-sans text-xl font-medium text-soft-black">
                  {formatPrice(product.price)}
                </p>
                <p className="font-sans text-xs text-muted">Precio incluye IVA</p>
              </div>
            )}
            {product.tallas && (
              <div className="flex flex-col gap-1">
                <p className="font-sans text-xs text-muted uppercase tracking-widest">Talla</p>
                <p className="font-sans text-sm text-soft-black font-medium">{product.tallas}</p>
              </div>
            )}
            {product.categoryId !== 'blusas' && (product.cadera || product.largo) && (
              <div className="flex flex-col gap-2">
                <p className="font-sans text-xs text-muted uppercase tracking-widest">Tallaje</p>
                <div className="flex flex-col gap-1">
                  {product.cadera && (
                    <div className="flex justify-between font-sans text-sm">
                      <span className="text-muted">Cadera</span>
                      <span className="text-soft-black font-medium">{product.cadera}</span>
                    </div>
                  )}
                  {product.largo && (
                    <div className="flex justify-between font-sans text-sm">
                      <span className="text-muted">Largo</span>
                      <span className="text-soft-black font-medium">{product.largo}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
            <ContactButtons product={product} />
            <hr className="border-border" />
            <ProductAccordion items={accordionItems} />
          </div>
        </div>
      </div>
    </div>
  );
}

// Carga el producto desde Firestore leyendo el slug de la URL.
// Se usa como fallback para productos nuevos que aún no tienen página estática.
export function ProductFallbackLoader() {
  const [product, setProduct] = useState<Product | null | undefined>(undefined);
  const [category, setCategory] = useState<Category | undefined>(undefined);

  useEffect(() => {
    // Extrae el slug real de la URL del navegador (ej: /productos/blusa-nueva/)
    const parts = window.location.pathname.replace(/\/$/, '').split('/');
    const slug = parts[parts.length - 1] ?? '';

    Promise.all([getProductBySlug(slug), getCategories()]).then(([p, cats]) => {
      setProduct(p ?? null);
      setCategory(cats.find((c) => c.id === p?.categoryId));
    });
  }, []);

  if (product === undefined) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <span className="font-sans text-xs uppercase tracking-widest text-muted">Cargando...</span>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
        <p className="font-sans text-sm text-muted">Producto no encontrado.</p>
        <Link
          href="/"
          className="font-sans text-xs uppercase tracking-widest underline text-soft-black"
        >
          Volver al catálogo
        </Link>
      </div>
    );
  }

  return <ProductDetailView product={product} category={category} />;
}
