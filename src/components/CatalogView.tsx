'use client';

import { useMemo, useState } from 'react';
import type { Product } from '@/features/products/types';
import type { Category } from '@/features/categories/types';
import { ProductCard } from './ProductCard';

interface CatalogViewProps {
  products: Product[];
  categories: Category[];
}

// Estilos reconocidos por categoría (orden: más largo primero para match correcto)
const TIPOS_POR_CATEGORIA: Record<string, string[]> = {
  pantalones: ['Wide Leg', 'Balloon', 'Palazzo', 'Culotte', 'Cargo', 'Baggy', 'Recto', 'Capri'],
  blusas: ['Manga Globo', 'Escote en V', 'Sin Mangas', 'Campesina', 'Crop'],
};

function getTipo(product: Product): string | null {
  if (product.tipo) return product.tipo;
  const estilos =
    TIPOS_POR_CATEGORIA[product.categoryId] ?? Object.values(TIPOS_POR_CATEGORIA).flat();
  // Ordenar por longitud desc para que "Wide Leg" gane sobre "Wide"
  const sorted = [...estilos].sort((a, b) => b.length - a.length);
  const name = product.name.toLowerCase();
  return sorted.find((e) => name.includes(e.toLowerCase())) ?? null;
}

export function CatalogView({ products, categories }: CatalogViewProps) {
  const [activeCategory, setActiveCategory] = useState<string>('');
  const [activeTipo, setActiveTipo] = useState<string>('');

  // Productos filtrados por categoría
  const byCategory = useMemo(
    () => (activeCategory ? products.filter((p) => p.categoryId === activeCategory) : products),
    [products, activeCategory]
  );

  // Tipos disponibles en la selección actual, ordenados alfabéticamente
  const tiposDisponibles = useMemo(() => {
    const set = new Set<string>();
    byCategory.forEach((p) => {
      const t = getTipo(p);
      if (t) set.add(t);
    });
    return Array.from(set).sort();
  }, [byCategory]);

  // Resultado final aplicando el filtro de tipo
  const filtered = useMemo(
    () => (activeTipo ? byCategory.filter((p) => getTipo(p) === activeTipo) : byCategory),
    [byCategory, activeTipo]
  );

  function selectCategory(cat: string) {
    setActiveCategory(cat);
    setActiveTipo(''); // reinicia tipo al cambiar categoría
  }

  return (
    <div>
      {/* ── Fila 1: filtro por categoría ── */}
      {categories.length > 1 && (
        <div
          role="group"
          aria-label="Filtrar por categoría"
          className="flex flex-wrap gap-2 mb-4 pb-4 border-b border-border"
        >
          <FilterButton active={activeCategory === ''} onClick={() => selectCategory('')}>
            Todo
          </FilterButton>
          {categories.map((cat) => (
            <FilterButton
              key={cat.id}
              active={activeCategory === cat.id}
              onClick={() => selectCategory(cat.id)}
            >
              {cat.name}
            </FilterButton>
          ))}
        </div>
      )}

      {/* ── Fila 2: filtro por tipo/estilo ── */}
      {tiposDisponibles.length > 1 && (
        <div
          role="group"
          aria-label="Filtrar por tipo"
          className="flex flex-wrap gap-2 mb-10 pb-4 border-b border-border"
        >
          <FilterButton active={activeTipo === ''} onClick={() => setActiveTipo('')} secondary>
            Todos los estilos
          </FilterButton>
          {tiposDisponibles.map((tipo) => (
            <FilterButton
              key={tipo}
              active={activeTipo === tipo}
              onClick={() => setActiveTipo(tipo)}
              secondary
            >
              {tipo}
            </FilterButton>
          ))}
        </div>
      )}

      {/* ── Grid de productos ── */}
      <div aria-live="polite" aria-atomic="false">
        {filtered.length === 0 ? (
          <div className="py-24 text-center">
            <p className="font-sans text-sm text-muted uppercase tracking-widest">
              No se encontraron productos
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-10">
            {filtered.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function FilterButton({
  active,
  onClick,
  children,
  secondary = false,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  secondary?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={[
        'font-sans text-xs uppercase tracking-widest px-3 py-1.5 transition-colors border',
        active
          ? secondary
            ? 'border-soft-black bg-soft-black text-white'
            : 'bg-soft-black border-soft-black text-white'
          : secondary
            ? 'border-border text-muted hover:border-soft-black hover:text-soft-black'
            : 'border-transparent text-muted hover:text-soft-black',
      ].join(' ')}
    >
      {children}
    </button>
  );
}
