'use client';

import { useMemo, useState } from 'react';
import { addFixedCost, deleteFixedCost, updateFixedCost } from '@/features/costs/api';
import type { Category } from '@/features/categories/types';
import { updateProduct } from '@/features/products/api';
import type { Product } from '@/features/products/types';
import {
  UNIT_LABEL,
  fixedCostsFor,
  groupCosts,
  itemsTotal,
  knownCostNames,
  lineTotal,
  productTotalCost,
  type CostItem,
  type CostUnit,
  type FixedCost,
  type Material,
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
  materials,
  categories,
  fixedCosts,
  onProductsChange,
  onFixedCostsChange,
}: {
  products: Product[];
  materials: Material[];
  categories: Category[];
  fixedCosts: FixedCost[];
  onProductsChange: (p: Product[]) => void;
  onFixedCostsChange: (f: FixedCost[]) => void;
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
    <CostsOverview
      products={products}
      categories={categories}
      fixedCosts={fixedCosts}
      onFixedCostsChange={onFixedCostsChange}
      onSelect={(id) => setSelectedId(id)}
    />
  );
}

/* ── Lista de productos + totales ── */

function CostsOverview({
  products,
  categories,
  fixedCosts,
  onFixedCostsChange,
  onSelect,
}: {
  products: Product[];
  categories: Category[];
  fixedCosts: FixedCost[];
  onFixedCostsChange: (f: FixedCost[]) => void;
  onSelect: (id: string) => void;
}) {
  const [search, setSearch] = useState('');
  const groups = useMemo(() => groupCosts(products, fixedCosts), [products, fixedCosts]);

  const withCost = products.filter((p) => (p.costItems?.length ?? 0) > 0);
  const totalCost = products.reduce((sum, p) => sum + productTotalCost(p, fixedCosts), 0);
  const q = search.trim().toLowerCase();
  const shown = products.filter(
    (p) => !q || p.name.toLowerCase().includes(q) || (p.sku ?? '').toLowerCase().includes(q)
  );

  return (
    <div className="space-y-10">
      <FixedCostsSection
        categories={categories}
        fixedCosts={fixedCosts}
        onChange={onFixedCostsChange}
      />

      <section className="space-y-4">
        <div>
          <h2 className="font-heading text-2xl text-soft-black mb-1">Costos por producto</h2>
          <p className="font-sans text-xs text-muted">
            Abre un producto y anota sus costos variables (lo que cambia de una prenda a otra, como
            la tela). Los costos constantes ya se suman solos. {withCost.length} de{' '}
            {products.length} productos tienen costos variables · costo total de todos{' '}
            {formatCOP(totalCost)}.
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

      <section className="space-y-4">
        <div>
          <h2 className="font-heading text-2xl text-soft-black mb-1">Totales por concepto</h2>
          <p className="font-sans text-xs text-muted">
            El sistema junta lo que tenga el mismo nombre en todos los productos (sin importar
            mayúsculas ni tildes) y lo suma. Los costos constantes se multiplican por el número de
            prendas a las que aplican.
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
                      <td className="px-4 py-3 font-sans text-sm text-soft-black">
                        {g.name}
                        {g.constant && (
                          <span className="ml-2 font-sans text-xs uppercase tracking-widest text-muted">
                            Constante
                          </span>
                        )}
                      </td>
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

/* ── Costos constantes: mismo monto por cada prenda ── */

function FixedCostsSection({
  categories,
  fixedCosts,
  onChange,
}: {
  categories: Category[];
  fixedCosts: FixedCost[];
  onChange: (f: FixedCost[]) => void;
}) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState('');

  const total = fixedCosts.reduce((sum, f) => sum + (f.categoryId ? 0 : f.amount), 0);
  const categoryName = (id?: string) =>
    id ? (categories.find((c) => c.id === id)?.name ?? id) : 'Todas las prendas';

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const data = {
        name: name.trim(),
        amount: Number(amount),
        categoryId: categoryId || undefined,
      };
      const id = await addFixedCost(data);
      onChange([...fixedCosts, { id, ...data }].sort((a, b) => a.name.localeCompare(b.name)));
      setName('');
      setAmount('');
    } catch {
      setError('No se pudo guardar. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAmount(f: FixedCost) {
    const value = Number(editAmount);
    if (Number.isNaN(value) || value < 0 || editAmount === '') return;
    await updateFixedCost(f.id, { amount: value });
    onChange(fixedCosts.map((x) => (x.id === f.id ? { ...x, amount: value } : x)));
    setEditingId(null);
  }

  async function handleDelete(f: FixedCost) {
    if (!confirm(`¿Eliminar el costo constante "${f.name}"? Dejará de sumarse a las prendas.`))
      return;
    await deleteFixedCost(f.id);
    onChange(fixedCosts.filter((x) => x.id !== f.id));
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-heading text-2xl text-soft-black mb-1">Costos constantes</h2>
        <p className="font-sans text-xs text-muted">
          Lo que cuesta lo mismo en cada prenda: mano de obra, bolsa de empaque, tirilla, marquilla.
          Los creas una sola vez y se suman solos al costo de cada producto. Si cambia el monto, se
          actualiza en todas las prendas. Los costos variables (como la tela) los anotas dentro de
          cada producto.
        </p>
      </div>

      <div className="bg-white shadow-sm divide-y divide-border">
        {fixedCosts.length === 0 && (
          <p className="font-sans text-sm text-muted px-4 py-5">
            Aún no hay costos constantes. Agrega el primero abajo.
          </p>
        )}
        {fixedCosts.map((f) => (
          <div key={f.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="font-sans text-sm text-soft-black">{f.name}</p>
              <p className="font-sans text-xs text-muted">{categoryName(f.categoryId)}</p>
            </div>
            <div className="flex items-center gap-4">
              {editingId === f.id ? (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="w-28 border border-border px-2 py-1.5 font-sans text-sm"
                    autoFocus
                  />
                  <button
                    onClick={() => handleSaveAmount(f)}
                    className="font-sans text-xs uppercase tracking-widest text-soft-black"
                  >
                    OK
                  </button>
                  <button
                    onClick={() => setEditingId(null)}
                    className="font-sans text-xs text-muted hover:text-soft-black"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => {
                    setEditingId(f.id);
                    setEditAmount(String(f.amount));
                  }}
                  title="Editar monto"
                  className="font-sans text-sm text-soft-black hover:underline"
                >
                  {formatCOP(f.amount)} por prenda
                </button>
              )}
              <button
                onClick={() => handleDelete(f)}
                className="font-sans text-xs uppercase tracking-widest text-red-500 hover:text-red-700"
              >
                Eliminar
              </button>
            </div>
          </div>
        ))}
        {fixedCosts.length > 0 && (
          <div className="flex items-center justify-between px-4 py-3 bg-[#f7f5f2]">
            <p className="font-sans text-xs uppercase tracking-widest text-muted">
              Constantes que aplican a todas las prendas
            </p>
            <p className="font-sans text-sm text-soft-black">{formatCOP(total)} por prenda</p>
          </div>
        )}
      </div>

      <form onSubmit={handleAdd} className="bg-white p-5 shadow-sm space-y-4">
        <h3 className="font-sans text-xs uppercase tracking-widest text-muted">
          Nuevo costo constante
        </h3>
        {error && <p className="font-sans text-xs text-red-600 bg-red-50 px-3 py-2">{error}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={Lbl}>Nombre</label>
            <input
              className={Input}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Mano de obra"
            />
          </div>
          <div>
            <label className={Lbl}>Monto por prenda (COP)</label>
            <input
              type="number"
              min={0}
              className={Input}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="25000"
            />
          </div>
          <div>
            <label className={Lbl}>Aplica a</label>
            <select
              className={Input}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">Todas las prendas</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  Solo {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <button
          type="submit"
          disabled={saving || !name.trim() || amount === '' || Number(amount) < 0}
          className={BtnPrimary}
        >
          {saving ? '...' : 'Agregar costo constante'}
        </button>
      </form>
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
