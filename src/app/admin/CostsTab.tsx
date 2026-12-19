'use client';

import { useMemo, useState } from 'react';
import { updateProduct } from '@/features/products/api';
import type { Product } from '@/features/products/types';
import {
  UNIT_LABEL,
  groupCosts,
  itemsTotal,
  knownCostNames,
  lineTotal,
  type CostItem,
  type CostUnit,
} from '@/features/costs/types';

const Input =
  'w-full border border-border px-3 py-2.5 font-sans text-sm text-soft-black bg-white focus:outline-none focus:border-soft-black';
const Lbl = 'block font-sans text-xs uppercase tracking-widest text-muted mb-1.5';
const BtnPrimary =
  'bg-soft-black text-white px-5 py-2.5 font-sans text-xs uppercase tracking-widest hover:bg-soft-black/80 disabled:opacity-40 transition-colors';
const Th = 'px-4 py-3 font-sans text-xs uppercase tracking-widest text-muted';

function formatCOP(amount: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    currencyDisplay: 'code',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatQty(n: number) {
  return new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(n);
}

/* ══════════════════════════════════════════════════════════
   PESTAÑA COSTOS
══════════════════════════════════════════════════════════ */

export default function CostsTab({
  products,
  onProductsChange,
}: {
  products: Product[];
  onProductsChange: (p: Product[]) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = products.find((p) => p.id === selectedId);

  if (selected) {
    return (
      <ProductCostsView
        product={selected}
        products={products}
        onProductsChange={onProductsChange}
        onBack={() => setSelectedId(null)}
      />
    );
  }

  return <CostsOverview products={products} onSelect={(id) => setSelectedId(id)} />;
}

/* ── Lista de productos + totales ── */

function CostsOverview({
  products,
  onSelect,
}: {
  products: Product[];
  onSelect: (id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const groups = useMemo(() => groupCosts(products), [products]);

  const withCost = products.filter((p) => (p.cost ?? 0) > 0);
  const totalCost = withCost.reduce((sum, p) => sum + (p.cost ?? 0), 0);
  const q = search.trim().toLowerCase();
  const shown = products.filter(
    (p) => !q || p.name.toLowerCase().includes(q) || (p.sku ?? '').toLowerCase().includes(q)
  );

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <div>
          <h2 className="font-heading text-2xl text-soft-black mb-1">Costos por producto</h2>
          <p className="font-sans text-xs text-muted">
            Abre un producto y anota lo que costó ese producto. {withCost.length} de{' '}
            {products.length} productos ya tienen costo · total {formatCOP(totalCost)}.
          </p>
        </div>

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
                <th className={`${Th} text-right`}>Costo</th>
                <th className={`${Th} text-right`}>Utilidad</th>
                <th className={`${Th} text-center`} />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map((p) => {
                const cost = p.cost ?? 0;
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
                    </td>
                    <td className="px-4 py-3 text-right font-sans text-sm text-soft-black">
                      {cost > 0 && p.price ? formatCOP(p.price - cost) : '—'}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => onSelect(p.id)}
                        className="font-sans text-xs uppercase tracking-widest text-soft-black hover:underline"
                      >
                        {cost > 0 ? 'Editar costos' : 'Agregar costos'}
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

      <section className="space-y-4">
        <div>
          <h2 className="font-heading text-2xl text-soft-black mb-1">Totales por concepto</h2>
          <p className="font-sans text-xs text-muted">
            El sistema junta lo que tenga el mismo nombre en todos los productos (sin importar
            mayúsculas ni tildes) y lo suma. Por eso conviene escribir igual cada tela o material.
          </p>
        </div>

        {groups.length === 0 ? (
          <p className="font-sans text-sm text-muted">
            Aún no hay costos. Cuando agregues costos a tus productos, aquí verás cuánto llevas
            gastado en cada tela o material.
          </p>
        ) : (
          <div className="bg-white shadow-sm overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="bg-[#f7f5f2]">
                <tr>
                  <th className={`${Th} text-left`}>Concepto</th>
                  <th className={`${Th} text-center`}>Productos</th>
                  <th className={`${Th} text-right`}>Cantidad</th>
                  <th className={`${Th} text-right`}>Promedio por unidad</th>
                  <th className={`${Th} text-right`}>Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {groups.map((g) => {
                  const units = Object.entries(g.quantities) as [
                    CostUnit,
                    { qty: number; total: number },
                  ][];
                  return (
                    <tr key={g.key}>
                      <td className="px-4 py-3 font-sans text-sm text-soft-black">{g.name}</td>
                      <td className="px-4 py-3 text-center font-sans text-sm text-muted">
                        {g.products}
                      </td>
                      <td className="px-4 py-3 text-right font-sans text-sm text-soft-black">
                        {units.length
                          ? units
                              .map(([u, v]) => `${formatQty(v.qty)} ${UNIT_LABEL[u]}`)
                              .join(' · ')
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-sans text-sm text-muted">
                        {units.length
                          ? units
                              .map(([u, v]) => `${formatCOP(v.total / v.qty)}/${UNIT_LABEL[u]}`)
                              .join(' · ')
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-sans text-sm text-soft-black">
                        {formatCOP(g.total)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-[#f7f5f2]">
                <tr>
                  <td colSpan={4} className={`${Th} text-right`}>
                    Total de todos los costos
                  </td>
                  <td className="px-4 py-3 text-right font-sans text-sm text-soft-black">
                    {formatCOP(groups.reduce((sum, g) => sum + g.total, 0))}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

/* ── Costos de un producto (se guarda solo) ── */

function ProductCostsView({
  product,
  products,
  onProductsChange,
  onBack,
}: {
  product: Product;
  products: Product[];
  onProductsChange: (p: Product[]) => void;
  onBack: () => void;
}) {
  const [items, setItems] = useState<CostItem[]>(product.costItems ?? []);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [copyFrom, setCopyFrom] = useState('');

  const suggestions = useMemo(() => knownCostNames(products), [products]);
  const total = itemsTotal(items);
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
                {p.name} — {formatCOP(p.cost ?? 0)}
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
  onItemsChange,
}: {
  items: CostItem[];
  /** Nombres ya usados en otros productos, para que coincidan al sumarlos. */
  suggestions: string[];
  onItemsChange: (items: CostItem[]) => void;
}) {
  const [name, setName] = useState('');
  const [qty, setQty] = useState('');
  const [unit, setUnit] = useState<CostUnit>('metro');
  const [amount, setAmount] = useState('');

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

      <p className="font-sans text-sm text-soft-black">
        Costo total del producto: <strong>{formatCOP(itemsTotal(items))}</strong>
      </p>
    </div>
  );
}
