'use client';

import { useMemo, useState } from 'react';
import { updateProduct } from '@/features/products/api';
import type { Product } from '@/features/products/types';
import {
  UNIT_LABEL,
  fixedCostsFor,
  itemsTotal,
  knownCostNames,
  lineTotal,
  productTotalCost,
  type CostItem,
  type CostUnit,
  type FixedCost,
  type Material,
} from '@/features/costs/types';
import { BtnPrimary, Input, Lbl, Th, formatCOP, formatQty } from './shared';

/* ══════════════════════════════════════════════════════════
   SECCIÓN: COSTOS POR PRODUCTO
   Lista de productos con su costo y, al abrir uno, sus costos variables.
══════════════════════════════════════════════════════════ */

export default function ProductCostsSection({
  products,
  materials,
  fixedCosts,
  onProductsChange,
}: {
  products: Product[];
  materials: Material[];
  fixedCosts: FixedCost[];
  onProductsChange: (p: Product[]) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = products.find((p) => p.id === selectedId);

  if (selected) {
    return (
      <ProductCostsView
        product={selected}
        products={products}
        materials={materials}
        fixedCosts={fixedCosts}
        onProductsChange={onProductsChange}
        onBack={() => setSelectedId(null)}
      />
    );
  }

  return (
    <ProductList products={products} fixedCosts={fixedCosts} onSelect={(id) => setSelectedId(id)} />
  );
}

function ProductList({
  products,
  fixedCosts,
  onSelect,
}: {
  products: Product[];
  fixedCosts: FixedCost[];
  onSelect: (id: string) => void;
}) {
  const [search, setSearch] = useState('');

  const withVariable = products.filter((p) => (p.costItems?.length ?? 0) > 0).length;
  const q = search.trim().toLowerCase();
  const shown = products.filter(
    (p) => !q || p.name.toLowerCase().includes(q) || (p.sku ?? '').toLowerCase().includes(q)
  );

  return (
    <section className="space-y-4">
      <p className="font-sans text-xs text-muted">
        Abre un producto y anota sus costos variables (lo que cambia de una prenda a otra, como la
        tela). Los costos constantes se suman solos. {withVariable} de {products.length} productos
        ya tienen costos variables.
      </p>

      <input
        className={Input}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Buscar producto o SKU..."
      />

      <div className="bg-white shadow-sm overflow-x-auto">
        <table className="w-full min-w-[640px]">
          <thead className="bg-[#f7f5f2]">
            <tr>
              <th className={`${Th} text-left`}>Producto</th>
              <th className={`${Th} text-right`}>Precio</th>
              <th className={`${Th} text-right`}>Costo total</th>
              <th className={`${Th} text-right`}>Utilidad</th>
              <th className={`${Th} text-center`} />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {shown.map((p) => {
              const cost = productTotalCost(p, fixedCosts);
              const hasVariable = (p.costItems?.length ?? 0) > 0;
              return (
                <tr key={p.id} className="hover:bg-[#f7f5f2]/40 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-sans text-sm text-soft-black">{p.name}</p>
                    {p.sku && <p className="font-sans text-xs text-muted">{p.sku}</p>}
                  </td>
                  <td className="px-4 py-3 text-right font-sans text-sm text-soft-black">
                    {p.price ? formatCOP(p.price) : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-sans text-sm text-soft-black">
                    {cost > 0 ? formatCOP(cost) : <span className="text-muted">Sin costo</span>}
                    {cost > 0 && !hasVariable && (
                      <span className="block font-sans text-xs text-amber-700">
                        Solo constantes
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-sans text-sm text-soft-black">
                    {cost > 0 && p.price ? formatCOP(p.price - cost) : '—'}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => onSelect(p.id)}
                      className="font-sans text-xs uppercase tracking-widest text-soft-black hover:underline"
                    >
                      {hasVariable ? 'Editar costos' : 'Agregar costos'}
                    </button>
                  </td>
                </tr>
              );
            })}
            {shown.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center font-sans text-sm text-muted">
                  No hay productos que coincidan.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ── Costos de un producto (se guarda solo) ── */

function ProductCostsView({
  product,
  products,
  materials,
  fixedCosts,
  onProductsChange,
  onBack,
}: {
  product: Product;
  products: Product[];
  materials: Material[];
  fixedCosts: FixedCost[];
  onProductsChange: (p: Product[]) => void;
  onBack: () => void;
}) {
  const [items, setItems] = useState<CostItem[]>(product.costItems ?? []);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [copyFrom, setCopyFrom] = useState('');

  const suggestions = useMemo(() => knownCostNames(products), [products]);
  const fixedItems = fixedCostsFor(product, fixedCosts);
  const total = productTotalCost({ ...product, costItems: items }, fixedCosts);
  const others = products.filter((p) => p.id !== product.id && (p.costItems?.length ?? 0) > 0);

  // Cada cambio (agregar o quitar una línea) se guarda de inmediato en el producto.
  async function handleItemsChange(next: CostItem[]) {
    const previous = items;
    setItems(next);
    setStatus('saving');
    try {
      const cost = itemsTotal(next);
      await updateProduct(product.id, { costItems: next, cost });
      onProductsChange(
        products.map((p) => (p.id === product.id ? { ...p, costItems: next, cost } : p))
      );
      setStatus('saved');
    } catch {
      setItems(previous);
      setStatus('error');
    }
  }

  function handleCopy(id: string) {
    setCopyFrom('');
    const source = products.find((p) => p.id === id);
    if (!source?.costItems?.length) return;
    handleItemsChange([...items, ...source.costItems]);
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-4">
        <button
          onClick={onBack}
          className="font-sans text-xs uppercase tracking-widest text-muted hover:text-soft-black transition-colors"
        >
          ← Volver
        </button>
        <div>
          <h2 className="font-heading text-2xl text-soft-black">{product.name}</h2>
          {product.sku && <p className="font-sans text-xs text-muted">{product.sku}</p>}
        </div>
      </div>

      <div className="bg-white p-5 shadow-sm space-y-5">
        <ProductCostEditor
          items={items}
          suggestions={suggestions}
          materials={materials}
          fixedItems={fixedItems}
          onItemsChange={handleItemsChange}
        />

        <div className="border-t border-border pt-4 grid grid-cols-3 gap-4">
          <Figure label="Costó" value={formatCOP(total)} />
          <Figure label="Precio de venta" value={product.price ? formatCOP(product.price) : '—'} />
          <Figure
            label="Utilidad"
            value={
              product.price
                ? `${formatCOP(product.price - total)} (${Math.round(((product.price - total) / product.price) * 100)}%)`
                : '—'
            }
          />
        </div>

        <p className="font-sans text-xs h-4">
          {status === 'saving' && <span className="text-muted">Guardando...</span>}
          {status === 'saved' && <span className="text-green-700">✓ Guardado en el producto</span>}
          {status === 'error' && (
            <span className="text-red-600">No se pudo guardar. Intenta de nuevo.</span>
          )}
        </p>
      </div>

      {others.length > 0 && (
        <div className="bg-white p-5 shadow-sm space-y-2">
          <label className={Lbl}>¿Es parecido a otro producto? Copia sus costos</label>
          <select className={Input} value={copyFrom} onChange={(e) => handleCopy(e.target.value)}>
            <option value="">Seleccionar producto...</option>
            {others.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {formatCOP(itemsTotal(p.costItems))}
              </option>
            ))}
          </select>
          <p className="font-sans text-xs text-muted">
            Se agregan sus líneas a este producto y luego ajustas lo que cambie.
          </p>
        </div>
      )}
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-sans text-xs uppercase tracking-widest text-muted mb-1">{label}</p>
      <p className="font-heading text-xl text-soft-black">{value}</p>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   EDITOR DE LÍNEAS DE COSTO (también se usa en el formulario de producto)
══════════════════════════════════════════════════════════ */

export function ProductCostEditor({
  items,
  suggestions,
  materials = [],
  fixedItems = [],
  onItemsChange,
}: {
  items: CostItem[];
  /** Costos constantes que ya aplican a este producto (solo lectura). */
  fixedItems?: FixedCost[];
  /** Materiales guardados que se pueden elegir (con su precio por metro o unidad). */
  materials?: Material[];
  /** Nombres ya usados en otros productos, para que coincidan al sumarlos. */
  suggestions: string[];
  onItemsChange: (items: CostItem[]) => void;
}) {
  const [name, setName] = useState('');
  const [qty, setQty] = useState('');
  const [unit, setUnit] = useState<CostUnit>('metro');
  const [amount, setAmount] = useState('');

  const [matId, setMatId] = useState('');
  const [matQty, setMatQty] = useState('');
  const mat = materials.find((m) => m.id === matId);

  function addMaterialLine() {
    if (!mat || !(Number(matQty) > 0)) return;
    onItemsChange([
      ...items,
      {
        name: mat.name,
        unit: mat.unit,
        qty: Number(matQty),
        unitPrice: mat.unitPrice,
        materialId: mat.id,
      },
    ]);
    setMatId('');
    setMatQty('');
  }

  const canAdd = !!name.trim() && Number(amount) > 0;

  function addItem() {
    if (!canAdd) return;
    const q = Number(qty);
    const total = Number(amount);
    const item: CostItem =
      q > 0
        ? { name: name.trim(), unit, qty: q, unitPrice: total / q }
        : { name: name.trim(), qty: 1, unitPrice: total };
    onItemsChange([...items, item]);
    setName('');
    setQty('');
    setAmount('');
  }

  return (
    <div className="space-y-4">
      {items.length > 0 ? (
        <div className="divide-y divide-border border border-border">
          {items.map((it, i) => (
            <div key={i} className="flex items-center justify-between gap-3 px-3 py-2.5">
              <div className="min-w-0">
                <p className="font-sans text-sm text-soft-black truncate">{it.name}</p>
                {it.unit && (
                  <p className="font-sans text-xs text-muted">
                    {formatQty(it.qty)} {UNIT_LABEL[it.unit]} · {formatCOP(it.unitPrice)}/
                    {UNIT_LABEL[it.unit]}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-sans text-sm text-soft-black">
                  {formatCOP(lineTotal(it))}
                </span>
                <button
                  type="button"
                  onClick={() => onItemsChange(items.filter((_, j) => j !== i))}
                  className="font-sans text-xs text-red-500 hover:text-red-700"
                  aria-label="Quitar"
                >
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="font-sans text-sm text-muted">
          Aún no hay costos en este producto. Agrega el primero abajo.
        </p>
      )}

      {materials.length > 0 && (
        <div className="space-y-3 bg-[#f7f5f2] p-3">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_8rem_auto] gap-3 sm:items-end">
            <div>
              <label className={Lbl}>Elegir de mis materiales</label>
              <select className={Input} value={matId} onChange={(e) => setMatId(e.target.value)}>
                <option value="">Seleccionar material...</option>
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — {formatCOP(m.unitPrice)}/{UNIT_LABEL[m.unit]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={Lbl}>Cantidad ({mat ? UNIT_LABEL[mat.unit] : '—'})</label>
              <input
                type="number"
                min={0}
                step="0.01"
                className={Input}
                value={matQty}
                onChange={(e) => setMatQty(e.target.value)}
                placeholder="1.5"
              />
            </div>
            <button
              type="button"
              onClick={addMaterialLine}
              disabled={!mat || !(Number(matQty) > 0)}
              className={BtnPrimary}
            >
              Agregar
            </button>
          </div>
        </div>
      )}

      <div className="space-y-3 bg-[#f7f5f2] p-3">
        <div>
          <label className={Lbl}>¿Qué fue? (tela, botones, confección, empaque...)</label>
          <input
            className={Input}
            list="cost-names"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej: Lino blanco"
          />
          <datalist id="cost-names">
            {suggestions.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div>
            <label className={Lbl}>Cuánto costó (COP)</label>
            <input
              type="number"
              min={0}
              className={Input}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="27000"
            />
          </div>
          <div>
            <label className={Lbl}>Cantidad (opcional)</label>
            <input
              type="number"
              min={0}
              step="0.01"
              className={Input}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              placeholder="1.5"
            />
          </div>
          <div>
            <label className={Lbl}>En</label>
            <select
              className={Input}
              value={unit}
              onChange={(e) => setUnit(e.target.value as CostUnit)}
            >
              <option value="metro">Metros</option>
              <option value="unidad">Unidades</option>
            </select>
          </div>
        </div>

        <button type="button" onClick={addItem} disabled={!canAdd} className={BtnPrimary}>
          Agregar costo
        </button>
      </div>

      {fixedItems.length > 0 && (
        <div className="border border-dashed border-border">
          <p className="px-3 pt-2 font-sans text-xs uppercase tracking-widest text-muted">
            Costos constantes (se suman solos)
          </p>
          <div className="divide-y divide-border">
            {fixedItems.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-3 px-3 py-2">
                <p className="font-sans text-sm text-soft-black truncate">{f.name}</p>
                <span className="font-sans text-sm text-soft-black shrink-0">
                  {formatCOP(f.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="font-sans text-sm text-soft-black">
        Costo total del producto:{' '}
        <strong>
          {formatCOP(itemsTotal(items) + fixedItems.reduce((sum, f) => sum + f.amount, 0))}
        </strong>
        {fixedItems.length > 0 && (
          <span className="text-muted">
            {' '}
            (variables {formatCOP(itemsTotal(items))} + constantes{' '}
            {formatCOP(fixedItems.reduce((sum, f) => sum + f.amount, 0))})
          </span>
        )}
      </p>
    </div>
  );
}
