import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getActiveProducts, getProductBySlug } from '@/features/products/api';
import { getCategories } from '@/features/categories/api';
import { ProductDetailView, ProductFallbackLoader } from '@/components/ProductDetail';

interface PageProps {
  params: { slug: string };
}

export async function generateStaticParams() {
  const products = await getActiveProducts();
  return [
    ...products.map((p) => ({ slug: p.slug })),
    // Página fallback: Firebase la sirve para cualquier producto nuevo
    // que todavía no tenga su página estática generada.
    { slug: '_fallback' },
  ];
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  if (params.slug === '_fallback') return { title: 'PIERA — Producto' };

  const product = await getProductBySlug(params.slug);
  if (!product) return { title: 'Producto no encontrado' };

  return {
    title: product.name,
    description: product.description.slice(0, 160),
    openGraph: {
      title: `${product.name} | PIERA`,
      description: product.description.slice(0, 160),
      images: product.images[0] ? [{ url: product.images[0], alt: product.name }] : [],
    },
  };
}

export default async function ProductPage({ params }: PageProps) {
  // Página fallback: carga el producto client-side leyendo el slug de la URL.
  // Firebase redirige aquí cualquier /productos/[slug-nuevo]/ sin página estática.
  if (params.slug === '_fallback') {
    return <ProductFallbackLoader />;
  }

  const [product, categories] = await Promise.all([getProductBySlug(params.slug), getCategories()]);

  if (!product) notFound();

  const category = categories.find((c) => c.id === product.categoryId);

  return <ProductDetailView product={product} category={category} />;
}
