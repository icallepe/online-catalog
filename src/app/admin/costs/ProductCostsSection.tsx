'use client';

import { useMemo, useState } from 'react';
import type { Category } from '@/features/categories/types';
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
  categories,
  fixedCosts,
  onProductsChange,
}: {
  products: Product[];
  materials: Material[];
  categories: Category[];
  fixedCosts: FixedCost[];
  onProductsChange: (p: Product[]) => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Los filtros viven aquí para que se conserven al abrir un producto y volver.
  const [filters, setFilters] = useState<ProductFilters>(DEFAULT_FILTERS);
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
    <ProductList
      products={products}
      categories={categories}
      fixedCosts={fixedCosts}
      filters={filters}
      onFiltersChange={setFilters}
      onSelect={(id) => setSelectedId(id)}
    />
  );
}

type SortKey = 'name' | 'price' | 'cost' | 'profit' | 'margin';
type SortDir = 'asc' | 'desc';
type VariableStatus = 'all' | 'pending' | 'done';

interface ProductFilters {
  search: string;
  categoryId: string;
  status: VariableStatus;
  sortKey: SortKey;
  sortDir: SortDir;
}

const DEFAULT_FILTERS: ProductFilters = {
  search: '',
  categoryId: '',
  status: 'all',
  sortKey: 'name',
  sortDir: 'asc',
};

const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: 'name:asc', label: 'Nombre (A → Z)' },
  { value: 'name:desc', label: 'Nombre (Z → A)' },
  { value: 'price:asc', label: 'Precio: menor a mayor' },
  { value: 'price:desc', label: 'Precio: mayor a menor' },
  { value: 'cost:asc', label: 'Costo: menor a mayor' },
  { value: 'cost:desc', label: 'Costo: mayor a menor' },
  { value: 'profit:asc', label: 'Utilidad: menor a mayor' },
  { value: 'profit:desc', label: 'Utilidad: mayor a menor' },
  { value: 'margin:asc', label: 'Margen: menor a mayor' },
  { value: 'margin:desc', label: 'Margen: mayor a menor' },
];

const STATUS_OPTIONS: { value: VariableStatus; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'pending', label: 'Sin costos variables' },
  { value: 'done', label: 'Con costos variables' },
];

interface Row {
  product: Product;
  cost: number;
  hasVariable: boolean;
  /** null = no se puede calcular (sin costo o sin precio). */
  profit: number | null;
  margin: number | null;
}

function toRow(product: Product, fixedCosts: FixedCost[]): Row {
  const cost = productTotalCost(product, fixedCosts);
  const price = product.price ?? 0;
  const canCompute = cost > 0 && price > 0;
  return {
    product,
    cost,
    hasVariable: (product.costItems?.length ?? 0) > 0,
    profit: canCompute ? price - cost : null,
    margin: canCompute ? ((price - cost) / price) * 100 : null,
  };
}

function sortValue(row: Row, key: Exclude<SortKey, 'name'>): number | null {
  switch (key) {
    case 'price':
      return row.product.price ? row.product.price : null;
    case 'cost':
      return row.cost > 0 ? row.cost : null;
    case 'profit':
      return row.profit;
    case 'margin':
      return row.margin;
  }
}

function sortRows(rows: Row[], key: SortKey, dir: SortDir): Row[] {
  const sign = dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (key === 'name') return sign * a.product.name.localeCompare(b.product.name, 'es');
    const va = sortValue(a, key);
    const vb = sortValue(b, key);
    // Los que no tienen el dato van siempre al final, sin importar el orden.
    if (va === null && vb === null) return a.product.name.localeCompare(b.product.name, 'es');
    if (va === null) return 1;
    if (vb === null) return -1;
    return sign * (va - vb) || a.product.name.localeCompare(b.product.name, 'es');
  });
}

function ProductList({
  products,
  categories,
  fixedCosts,
  filters,
  onFiltersChange,
  onSelect,
}: {
  products: Product[];
  categories: Category[];
  fixedCosts: FixedCost[];
  filters: ProductFilters;
  onFiltersChange: (f: ProductFilters) => void;
  onSelect: (id: string) => void;
}) {
  const set = (patch: Partial<ProductFilters>) => onFiltersChange({ ...filters, ...patch });

  const rows = useMemo(() => products.map((p) => toRow(p, fixedCosts)), [products, fixedCosts]);
  const pendingCount = rows.filter((r) => !r.hasVariable).length;

  const q = filters.search.trim().toLowerCase();
  const shown = useMemo(() => {
    const filtered = rows.filter(
      (r) =>
        (!q ||
          r.product.name.toLowerCase().includes(q) ||
          (r.product.sku ?? '').toLowerCase().includes(q)) &&
        (!filters.categoryId || r.product.categoryId === filters.categoryId) &&
        (filters.status === 'all' ||
          (filters.status === 'pending' ? !r.hasVariable : r.hasVariable))
    );
    return sortRows(filtered, filters.sortKey, filters.sortDir);
  }, [rows, q, filters.categoryId, filters.status, filters.sortKey, filters.sortDir]);

  const isFiltered = !!q || !!filters.categoryId || filters.status !== 'all';
  const sortedCategories = [...categories].sort((a, b) => a.order - b.order);

  // Clic en el encabezado: ordena por esa columna; otro clic invierte el orden.
  function sortBy(key: SortKey) {
    set(
      filters.sortKey === key
        ? { sortDir: filters.sortDir === 'asc' ? 'desc' : 'asc' }
        : { sortKey: key, sortDir: 'asc' }
    );
  }

  function SortHeader({ k, label, align }: { k: SortKey; label: string; align: string }) {
    const active = filters.sortKey === k;
    return (
      <th
        className={`${Th} ${align}`}
        aria-sort={active ? (filters.sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
      >
        <button
          type="button"
          onClick={() => sortBy(k)}
          className={`uppercase tracking-widest hover:text-soft-black transition-colors ${active ? 'text-soft-black' : ''}`}
        >
          {label}
          <span className="ml-1">{active ? (filters.sortDir === 'asc' ? '↑' : '↓') : '↕'}</span>
        </button>
      </th>
    );
  }

  return (
    <section className="space-y-4">
      <p className="font-sans text-xs text-muted">
        Abre un producto y anota sus costos variables (lo que cambia de una prenda a otra, como la
        tela). Los costos constantes se suman solos. {products.length - pendingCount} de{' '}
        {products.length} productos ya tienen costos variables.
      </p>

      <div className="bg-white p-4 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-1">
            <label className={Lbl}>Buscar</label>
            <input
              className={Input}
              value={filters.search}
              onChange={(e) => set({ search: e.target.value })}
              placeholder="Producto o SKU..."
            />
          </div>
          <div>
            <label className={Lbl}>Categoría</label>
            <select
              className={Input}
              value={filters.categoryId}
              onChange={(e) => set({ categoryId: e.target.value })}
            >
              <option value="">Todas ({products.length})</option>
              {sortedCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({products.filter((p) => p.categoryId === c.id).length})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={Lbl}>Ordenar por</label>
            <select
              className={Input}
              value={`${filters.sortKey}:${filters.sortDir}`}
              onChange={(e) => {
                const [sortKey, sortDir] = e.target.value.split(':') as [SortKey, SortDir];
                set({ sortKey, sortDir });
              }}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {STATUS_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => set({ status: o.value })}
                className={`px-3 py-1.5 border font-sans text-xs uppercase tracking-widest transition-colors ${
                  filters.status === o.value
                    ? 'bg-soft-black text-white border-soft-black'
                    : 'bg-white text-muted border-border hover:border-soft-black hover:text-soft-black'
                }`}
              >
                {o.label}
                {o.value === 'pending' && <span className="ml-2 opacity-60">{pendingCount}</span>}
              </button>
            ))}
          </div>
          <p className="font-sans text-xs text-muted">
            Mostrando {shown.length} de {products.length}
            {isFiltered && (
              <button
                type="button"
                onClick={() =>
                  onFiltersChange({
                    ...DEFAULT_FILTERS,
                    sortKey: filters.sortKey,
                    sortDir: filters.sortDir,
                  })
                }
                className="ml-3 uppercase tracking-widest text-soft-black hover:underline"
              >
                Quitar filtros
              </button>
            )}
          </p>
        </div>
      </div>

      <div className="bg-white shadow-sm overflow-x-auto">
        <table className="w-full min-w-[720px]">
          <thead className="bg-[#f7f5f2]">
            <tr>
              <SortHeader k="name" label="Producto" align="text-left" />
              <SortHeader k="price" label="Precio" align="text-right" />
              <SortHeader k="cost" label="Costo total" align="text-right" />
              <SortHeader k="profit" label="Utilidad" align="text-right" />
              <th className={`${Th} text-center`} />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {shown.map(({ product: p, cost, hasVariable, profit, margin }) => (
              <tr key={p.id} className="hover:bg-[#f7f5f2]/40 transition-colors">
                <td className="px-4 py-3">
                  <p className="font-sans text-sm text-soft-black">{p.name}</p>
                  <p className="font-sans text-xs text-muted">
                    {p.sku}
                    {p.sku && ' · '}
                    {categories.find((c) => c.id === p.categoryId)?.name ?? p.categoryId}
                  </p>
                </td>
                <td className="px-4 py-3 text-right font-sans text-sm text-soft-black">
                  {p.price ? formatCOP(p.price) : '—'}
                </td>
                <td className="px-4 py-3 text-right font-sans text-sm text-soft-black">
                  {cost > 0 ? formatCOP(cost) : <span className="text-muted">Sin costo</span>}
                  {cost > 0 && !hasVariable && (
                    <span className="block font-sans text-xs text-amber-700">Solo constantes</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right font-sans text-sm text-soft-black">
                  {profit !== null ? formatCOP(profit) : '—'}
                  {margin !== null && (
                    <span className="block font-sans text-xs text-muted">
                      {Math.round(margin)}% de margen
                    </span>
                  )}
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
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center font-sans text-sm text-muted">
                  No hay productos que coincidan con los filtros.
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
  // Los cuatro datos de un costo: qué es, cuánto costó en total, cuánto se compró y cuánto usa esta prenda.
  const [name, setName] = useState('');
  const [total, setTotal] = useState('');
  const [buyQty, setBuyQty] = useState('');
  const [unit, setUnit] = useState<CostUnit>('metro');
  const [used, setUsed] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);

  const [matId, setMatId] = useState('');
  const [matQty, setMatQty] = useState('');
  const mat = materials.find((m) => m.id === matId);

  const totalN = Number(total);
  const buyN = Number(buyQty);
  const usedN = Number(used);
  // Con cantidades: el costo de la prenda es (total ÷ cantidad comprada) × lo que usa.
  // Sin cantidades: es un costo fijo de la prenda (ej: confección) y el monto es lo que cuesta.
  const measured = buyQty !== '' || used !== '';
  const unitPrice = buyN > 0 ? totalN / buyN : 0;
  const garmentCost = measured ? unitPrice * usedN : totalN;
  const measuredOk = !measured || (buyN > 0 && usedN > 0);
  const canAdd = !!name.trim() && totalN > 0 && measuredOk;
  const overused = measured && buyN > 0 && usedN > buyN;
  const u = UNIT_LABEL[unit];

  function resetForm() {
    setName('');
    setTotal('');
    setBuyQty('');
    setUsed('');
    setEditingIndex(null);
  }

  function buildItem(): CostItem {
    if (!measured) return { name: name.trim(), qty: 1, unitPrice: totalN };
    return {
      name: name.trim(),
      unit,
      qty: usedN,
      unitPrice: totalN / buyN,
      purchaseTotal: totalN,
      purchaseQty: buyN,
    };
  }

  function submit() {
    if (!canAdd) return;
    const item = buildItem();
    if (editingIndex !== null) {
      // Conserva el enlace con el material guardado, si lo tenía.
      const previous = items[editingIndex];
      onItemsChange(
        items.map((it, i) =>
          i === editingIndex
            ? { ...item, ...(previous.materialId ? { materialId: previous.materialId } : {}) }
            : it
        )
      );
    } else {
      onItemsChange([...items, item]);
    }
    resetForm();
  }

  function startEdit(index: number) {
    const it = items[index];
    setEditingIndex(index);
    setName(it.name);
    if (it.unit) {
      setUnit(it.unit);
      setTotal(String(it.purchaseTotal ?? lineTotal(it)));
      setBuyQty(String(it.purchaseQty ?? it.qty));
      setUsed(String(it.qty));
    } else {
      setTotal(String(lineTotal(it)));
      setBuyQty('');
      setUsed('');
    }
  }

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
        ...(mat.purchaseTotal && mat.purchaseQty
          ? { purchaseTotal: mat.purchaseTotal, purchaseQty: mat.purchaseQty }
          : {}),
      },
    ]);
    setMatId('');
    setMatQty('');
  }

  return (
    // Este editor vive dentro del formulario del producto: Enter no debe guardar el producto.
    <div
      className="space-y-4"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') e.preventDefault();
      }}
    >
      {items.length > 0 ? (
        <div className="divide-y divide-border border border-border">
          {items.map((it, i) => (
            <div
              key={i}
              className={`flex items-center justify-between gap-3 px-3 py-2.5 ${
                editingIndex === i ? 'bg-amber-50' : ''
              }`}
            >
              <div className="min-w-0">
                <p className="font-sans text-sm text-soft-black truncate">{it.name}</p>
                {it.unit && (
                  <p className="font-sans text-xs text-muted">
                    {it.purchaseTotal && it.purchaseQty
                      ? `Compra: ${formatQty(it.purchaseQty)} ${UNIT_LABEL[it.unit]} por ${formatCOP(it.purchaseTotal)} · `
                      : ''}
                    {formatCOP(it.unitPrice)}/{UNIT_LABEL[it.unit]} · usa {formatQty(it.qty)}{' '}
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
                  onClick={() => startEdit(i)}
                  className="font-sans text-xs uppercase tracking-widest text-muted hover:text-soft-black"
                >
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (editingIndex === i) resetForm();
                    onItemsChange(items.filter((_, j) => j !== i));
                  }}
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
              <label className={Lbl}>Cuánto usa ({mat ? UNIT_LABEL[mat.unit] : '—'})</label>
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

      <div className={`space-y-4 p-3 ${editingIndex !== null ? 'bg-amber-50' : 'bg-[#f7f5f2]'}`}>
        <p className="font-sans text-xs uppercase tracking-widest text-muted">
          {editingIndex !== null ? 'Editando un costo' : 'Agregar un costo'}
        </p>

        <div>
          <label className={Lbl}>¿Qué fue? (tela, botones, confección...)</label>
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

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className={Lbl}>1. Costó en total (COP)</label>
            <input
              type="number"
              min={0}
              className={Input}
              value={total}
              onChange={(e) => setTotal(e.target.value)}
              placeholder="540000"
            />
          </div>
          <div>
            <label className={Lbl}>2. Cantidad total comprada</label>
            <input
              type="number"
              min={0}
              step="0.01"
              className={Input}
              value={buyQty}
              onChange={(e) => setBuyQty(e.target.value)}
              placeholder="30"
            />
          </div>
          <div>
            <label className={Lbl}>Medida</label>
            <select
              className={Input}
              value={unit}
              onChange={(e) => setUnit(e.target.value as CostUnit)}
            >
              <option value="metro">Metros</option>
              <option value="unidad">Unidades</option>
            </select>
          </div>
          <div>
            <label className={Lbl}>3. Usa esta prenda ({u})</label>
            <input
              type="number"
              min={0}
              step="0.01"
              className={Input}
              value={used}
              onChange={(e) => setUsed(e.target.value)}
              placeholder="1.5"
            />
          </div>
        </div>

        {canAdd ? (
          <div className="bg-white border border-border px-3 py-2.5 font-sans text-sm text-soft-black space-y-0.5">
            {measured && (
              <p className="text-muted">
                Cada {unit} cuesta <span className="text-soft-black">{formatCOP(unitPrice)}</span>
              </p>
            )}
            <p>
              En esta prenda: <strong>{formatCOP(Math.round(garmentCost))}</strong>
              {measured && (
                <span className="text-muted">
                  {' '}
                  ({formatQty(usedN)} {u} × {formatCOP(unitPrice)})
                </span>
              )}
            </p>
          </div>
        ) : (
          <p className="font-sans text-xs text-muted">
            Ejemplo con tela: costó 540.000 en total, compraste 30 metros y esta prenda usa 1,5
            metros. Si es un costo fijo de la prenda (como la confección), pon solo el monto y deja
            las cantidades vacías.
            {measured && !measuredOk && (
              <span className="block text-amber-700 mt-1">
                Si pones cantidades, completa la cantidad comprada y lo que usa la prenda.
              </span>
            )}
          </p>
        )}
        {overused && (
          <p className="font-sans text-xs text-amber-700">
            Ojo: la prenda usa más de lo que compraste. Revisa las cantidades.
          </p>
        )}

        <div className="flex items-center gap-3">
          <button type="button" onClick={submit} disabled={!canAdd} className={BtnPrimary}>
            {editingIndex !== null ? 'Guardar cambios' : 'Agregar costo'}
          </button>
          {editingIndex !== null && (
            <button
              type="button"
              onClick={resetForm}
              className="font-sans text-xs uppercase tracking-widest text-muted hover:text-soft-black"
            >
              Cancelar
            </button>
          )}
        </div>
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
