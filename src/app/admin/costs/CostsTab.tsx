'use client';

import { useState } from 'react';
import type { Category } from '@/features/categories/types';
import type { Product } from '@/features/products/types';
import type { FixedCost, Material } from '@/features/costs/types';
import FixedCostsSection from './FixedCostsSection';
import MaterialsSection from './MaterialsSection';
import ProductCostsSection from './ProductCostsSection';
import TotalsSection from './TotalsSection';

type Section = 'products' | 'materials' | 'fixed' | 'totals';

/* ══════════════════════════════════════════════════════════
   PESTAÑA COSTOS (única)
   - Por producto: lo que costó cada prenda (costos variables).
   - Materiales: telas e insumos con su precio, enlazados a productos.
   - Costos constantes: lo que tiene toda prenda (mano de obra, empaque...).
   - Totales: todo sumado y agrupado por concepto.
══════════════════════════════════════════════════════════ */

export default function CostsTab({
  products,
  materials,
  categories,
  fixedCosts,
  onProductsChange,
  onMaterialsChange,
  onFixedCostsChange,
}: {
  products: Product[];
  materials: Material[];
  categories: Category[];
  fixedCosts: FixedCost[];
  onProductsChange: (p: Product[]) => void;
  onMaterialsChange: (m: Material[]) => void;
  onFixedCostsChange: (f: FixedCost[]) => void;
}) {
  const [section, setSection] = useState<Section>('products');

  const sections: { key: Section; label: string; hint: string; count?: number }[] = [
    {
      key: 'products',
      label: 'Por producto',
      hint: 'Costos de cada prenda',
      count: products.length,
    },
    {
      key: 'materials',
      label: 'Materiales',
      hint: 'Telas e insumos',
      count: materials.length,
    },
    {
      key: 'fixed',
      label: 'Costos constantes',
      hint: 'Mano de obra, empaque...',
      count: fixedCosts.length,
    },
    { key: 'totals', label: 'Totales', hint: 'Todo sumado' },
  ];
  const current = sections.find((s) => s.key === section);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-2xl text-soft-black">Costos</h2>
        <p className="font-sans text-xs text-muted mt-0.5">
          Costo total de una prenda = costos variables (tela y lo propio de cada producto) + costos
          constantes (lo que tiene toda prenda).
        </p>
      </div>

      <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label="Secciones de costos">
        {sections.map((s) => (
          <button
            key={s.key}
            role="tab"
            aria-selected={section === s.key}
            onClick={() => setSection(s.key)}
            className={`shrink-0 px-4 py-2.5 border font-sans text-xs uppercase tracking-widest transition-colors ${
              section === s.key
                ? 'bg-soft-black text-white border-soft-black'
                : 'bg-white text-muted border-border hover:border-soft-black hover:text-soft-black'
            }`}
          >
            {s.label}
            {s.count !== undefined && <span className="ml-2 opacity-60">{s.count}</span>}
          </button>
        ))}
      </div>
      {current && <p className="font-sans text-xs text-muted -mt-3">{current.hint}</p>}

      {section === 'products' && (
        <ProductCostsSection
          products={products}
          materials={materials}
          categories={categories}
          fixedCosts={fixedCosts}
          onProductsChange={onProductsChange}
        />
      )}
      {section === 'materials' && (
        <MaterialsSection
          products={products}
          materials={materials}
          onMaterialsChange={onMaterialsChange}
          onProductsChange={onProductsChange}
        />
      )}
      {section === 'fixed' && (
        <FixedCostsSection
          categories={categories}
          fixedCosts={fixedCosts}
          onChange={onFixedCostsChange}
        />
      )}
      {section === 'totals' && <TotalsSection products={products} fixedCosts={fixedCosts} />}
    </div>
  );
}
