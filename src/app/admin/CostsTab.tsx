'use client';

import { useState } from 'react';
import {
  addExpense,
  addMaterial,
  deleteExpense,
  deleteMaterial,
  updateMaterial,
} from '@/features/costs/api';
import { updateProduct } from '@/features/products/api';
import type { Product } from '@/features/products/types';
import {
  COST_KIND_LABEL,
  EXPENSE_CATEGORIES,
  type CostItem,
  type CostKind,
  type Expense,
  type ExpenseCategory,
  type Material,
  type MaterialCategory,
  type MaterialUnit,
  itemsTotal,
} from '@/features/costs/types';

const Input =
  'w-full border border-border px-3 py-2.5 font-sans text-sm text-soft-black bg-white focus:outline-none focus:border-soft-black';
const Lbl = 'block font-sans text-xs uppercase tracking-widest text-muted mb-1.5';
const BtnPrimary =
  'bg-soft-black text-white px-5 py-2.5 font-sans text-xs uppercase tracking-widest hover:bg-soft-black/80 disabled:opacity-40 transition-colors';

export function formatCOP(amount: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    currencyDisplay: 'code',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(iso: string) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function todayISO() {
  return new Date().toISOString().split('T')[0];
}

const unitLabel: Record<MaterialUnit, string> = { metro: 'm', unidad: 'und' };

/* ══════════════════════════════════════════════════════════
   PESTAÑA COSTOS
══════════════════════════════════════════════════════════ */

export default function CostsTab({
  products,
  materials,
  expenses,
  onProductsChange,
  onMaterialsChange,
  onExpensesChange,
}: {
  products: Product[];
  materials: Material[];
  expenses: Expense[];
  onProductsChange: (p: Product[]) => void;
  onMaterialsChange: (m: Material[]) => void;
  onExpensesChange: (e: Expense[]) => void;
}) {
  return (
    <div className="space-y-12">
      <ProductCostsSection
        products={products}
        materials={materials}
        expenses={expenses}
        onProductsChange={onProductsChange}
        onExpensesChange={onExpensesChange}
      />
      <MaterialsSection materials={materials} onChange={onMaterialsChange} />
      <ExpensesSection products={products} expenses={expenses} onChange={onExpensesChange} />
    </div>
  );
}

/* ── Materiales ── */

function MaterialsSection({
  materials,
  onChange,
}: {
  materials: Material[];
  onChange: (m: Material[]) => void;
}) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<MaterialCategory>('tela');
  const [unit, setUnit] = useState<MaterialUnit>('metro');
  const [unitPrice, setUnitPrice] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState('');

  function changeCategory(c: MaterialCategory) {
    setCategory(c);
    setUnit(c === 'tela' ? 'metro' : 'unidad');
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const data = { name: name.trim(), category, unit, unitPrice: Number(unitPrice) };
      const id = await addMaterial(data);
      onChange([...materials, { id, ...data }].sort((a, b) => a.name.localeCompare(b.name)));
      setName('');
      setUnitPrice('');
    } catch {
      setError('No se pudo guardar el material. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  async function handleSavePrice(m: Material) {
    const price = Number(editPrice);
    if (Number.isNaN(price) || price < 0) return;
    await updateMaterial(m.id, { unitPrice: price });
    onChange(materials.map((x) => (x.id === m.id ? { ...x, unitPrice: price } : x)));
    setEditingId(null);
  }

  async function handleDelete(m: Material) {
    if (!confirm(`¿Eliminar "${m.name}"? Los productos que ya lo usan conservan su costo.`)) return;
    await deleteMaterial(m.id);
    onChange(materials.filter((x) => x.id !== m.id));
  }

  return (
    <section className="space-y-5">
      <div>
        <h2 className="font-heading text-2xl text-soft-black mb-1">Materiales</h2>
        <p className="font-sans text-xs text-muted">
          Telas con precio por metro, insumos (botones, hilo, cierres) con precio por unidad. Luego
          los usas al armar el costo de cada prenda. Cambiar el precio aquí no altera prendas ya
          guardadas hasta que las vuelvas a guardar.
        </p>
      </div>

      <div className="bg-white shadow-sm divide-y divide-border">
        {materials.length === 0 && (
          <p className="font-sans text-sm text-muted px-4 py-6">Aún no hay materiales.</p>
        )}
        {materials.map((m) => (
          <div key={m.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="font-sans text-sm text-soft-black truncate">{m.name}</p>
              <p className="font-sans text-xs text-muted uppercase">{m.category}</p>
            </div>
            <div className="flex items-center gap-4 shrink-0">
              {editingId === m.id ? (
                <>
                  <input
                    type="number"
                    min={0}
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="w-28 border border-border px-2 py-1.5 font-sans text-sm"
                  />
                  <button
                    onClick={() => handleSavePrice(m)}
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
                </>
              ) : (
                <>
                  <button
                    onClick={() => {
                      setEditingId(m.id);
                      setEditPrice(String(m.unitPrice));
                    }}
                    title="Editar precio"
                    className="font-sans text-sm text-soft-black hover:underline"
                  >
                    {formatCOP(m.unitPrice)} / {m.unit}
                  </button>
                  <button
                    onClick={() => handleDelete(m)}
                    className="font-sans text-xs uppercase tracking-widest text-red-500 hover:text-red-700"
                  >
                    Eliminar
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={handleAdd} className="bg-white p-5 shadow-sm space-y-4">
        <h3 className="font-sans text-xs uppercase tracking-widest text-muted">Nuevo material</h3>
        {error && <p className="font-sans text-xs text-red-600 bg-red-50 px-3 py-2">{error}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={Lbl}>Nombre</label>
            <input
              className={Input}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="Ej: Lino blanco, Botones nácar"
            />
          </div>
          <div>
            <label className={Lbl}>Tipo</label>
            <select
              className={Input}
              value={category}
              onChange={(e) => changeCategory(e.target.value as MaterialCategory)}
            >
              <option value="tela">Tela</option>
              <option value="insumo">Insumo</option>
              <option value="otro">Otro</option>
            </select>
          </div>
          <div>
            <label className={Lbl}>Se cobra por</label>
            <select
              className={Input}
              value={unit}
              onChange={(e) => setUnit(e.target.value as MaterialUnit)}
            >
              <option value="metro">Metro</option>
              <option value="unidad">Unidad</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className={Lbl}>Precio por {unit} (COP)</label>
            <input
              className={Input}
              type="number"
              min={0}
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              required
              placeholder={unit === 'metro' ? '18000' : '500'}
            />
          </div>
        </div>
        <button type="submit" disabled={saving || !name.trim()} className={BtnPrimary}>
          {saving ? '...' : 'Agregar material'}
        </button>
      </form>
    </section>
  );
}

/* ── Gastos generales ── */

function ExpensesSection({
  products,
  expenses,
  onChange,
}: {
  products: Product[];
  expenses: Expense[];
  onChange: (e: Expense[]) => void;
}) {
  const [productId, setProductId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [concept, setConcept] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('taller');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const linkedProduct = products.find((p) => p.id === productId);
      const data = {
        date,
        concept: concept.trim(),
        category,
        amount: Number(amount),
        productId: linkedProduct?.id,
        productName: linkedProduct?.name,
        notes: notes.trim() || undefined,
      };
      const id = await addExpense(data);
      onChange([{ id, ...data }, ...expenses].sort((a, b) => b.date.localeCompare(a.date)));
      setConcept('');
      setAmount('');
      setNotes('');
    } catch {
      setError('No se pudo guardar el gasto. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(x: Expense) {
    if (!confirm(`¿Eliminar el gasto "${x.concept}"?`)) return;
    await deleteExpense(x.id);
    onChange(expenses.filter((e) => e.id !== x.id));
  }

  return (
    <section className="space-y-5">
      <div>
        <h2 className="font-heading text-2xl text-soft-black mb-1">Gastos</h2>
        <p className="font-sans text-xs text-muted">
          Si ligas el gasto a un producto, se suma al costo de esa prenda (cuenta cuando se vende).
          Sin producto es un gasto general del negocio (publicidad, envíos, etc.). La tela y los
          insumos van en los costos del producto, no aquí, para no contarlos dos veces.
        </p>
      </div>

      <form onSubmit={handleAdd} className="bg-white p-5 shadow-sm space-y-4">
        <h3 className="font-sans text-xs uppercase tracking-widest text-muted">Nuevo gasto</h3>
        {error && <p className="font-sans text-xs text-red-600 bg-red-50 px-3 py-2">{error}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={Lbl}>Producto (opcional)</label>
            <select
              className={Input}
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
            >
              <option value="">— Gasto general (sin producto) —</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku ? `${p.sku} · ` : ''}
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={Lbl}>Fecha</label>
            <input
              type="date"
              className={Input}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <div>
            <label className={Lbl}>Categoría</label>
            <select
              className={Input}
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={Lbl}>Concepto</label>
            <input
              className={Input}
              value={concept}
              onChange={(e) => setConcept(e.target.value)}
              required
              placeholder="Ej: Envío Servientrega"
            />
          </div>
          <div>
            <label className={Lbl}>Monto (COP)</label>
            <input
              type="number"
              min={0}
              className={Input}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              placeholder="12000"
            />
          </div>
          <div className="sm:col-span-2">
            <label className={Lbl}>Notas (opcional)</label>
            <input className={Input} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <button type="submit" disabled={saving || !concept.trim()} className={BtnPrimary}>
          {saving ? '...' : 'Agregar gasto'}
        </button>
      </form>

      <div className="bg-white shadow-sm overflow-x-auto">
        {expenses.length === 0 ? (
          <p className="font-sans text-sm text-muted px-4 py-6">Aún no hay gastos registrados.</p>
        ) : (
          <table className="w-full min-w-[520px]">
            <tbody className="divide-y divide-border">
              {expenses.slice(0, 100).map((x) => (
                <tr key={x.id}>
                  <td className="px-4 py-3 font-sans text-sm text-muted whitespace-nowrap">
                    {formatDate(x.date)}
                  </td>
                  <td className="px-4 py-3 font-sans text-sm text-soft-black">
                    {x.concept}
                    {x.productName && (
                      <span className="block text-xs text-muted">Prenda: {x.productName}</span>
                    )}
                    {x.notes && <span className="block text-xs text-muted">{x.notes}</span>}
                  </td>
                  <td className="px-4 py-3 font-sans text-xs text-muted uppercase">
                    {EXPENSE_CATEGORIES.find((c) => c.value === x.category)?.label}
                  </td>
                  <td className="px-4 py-3 font-sans text-sm text-soft-black text-right whitespace-nowrap">
                    {formatCOP(x.amount)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDelete(x)}
                      className="font-sans text-xs uppercase tracking-widest text-red-500 hover:text-red-700"
                    >
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

/* ══════════════════════════════════════════════════════════
   EDITOR DE COSTOS DE UNA PRENDA (varias líneas)
══════════════════════════════════════════════════════════ */

export function ProductCostEditor({
  materials,
  items,
  linkedExpenses,
  onDeleteLinkedExpense,
  onItemsChange,
}: {
  materials: Material[];
  items: CostItem[];
  /** Gastos ligados a este producto (solo lectura; se gestionan en Costos > Gastos). */
  linkedExpenses: Expense[];
  onDeleteLinkedExpense?: (x: Expense) => void;
  onItemsChange: (items: CostItem[]) => void;
}) {
  const [kind, setKind] = useState<CostKind>('material');
  const [pickId, setPickId] = useState('');
  const [qty, setQty] = useState('');
  const [concept, setConcept] = useState('');
  const [amount, setAmount] = useState('');

  const picked = materials.find((m) => m.id === pickId);
  const linkedTotal = linkedExpenses.reduce((sum, x) => sum + x.amount, 0);
  const total = itemsTotal(items) + linkedTotal;

  const canAdd =
    kind === 'material' ? !!picked && Number(qty) > 0 : !!concept.trim() && Number(amount) > 0;

  function addItem() {
    if (!canAdd) return;
    const item: CostItem =
      kind === 'material' && picked
        ? {
            kind: 'material',
            materialId: picked.id,
            name: picked.name,
            unit: picked.unit,
            qty: Number(qty),
            unitPrice: picked.unitPrice,
          }
        : { kind, name: concept.trim(), qty: 1, unitPrice: Number(amount) };
    onItemsChange([...items, item]);
    setPickId('');
    setQty('');
    setConcept('');
    setAmount('');
  }

  return (
    <div className="space-y-4">
      {items.length > 0 && (
        <div className="divide-y divide-border border border-border">
          {items.map((it, i) => (
            <div key={i} className="flex items-center justify-between gap-3 px-3 py-2">
              <div className="min-w-0">
                <p className="font-sans text-sm text-soft-black truncate">{it.name}</p>
                <p className="font-sans text-xs text-muted">
                  {COST_KIND_LABEL[it.kind ?? 'material']}
                  {(it.kind ?? 'material') === 'material' &&
                    ` · ${it.qty} ${it.unit ? unitLabel[it.unit] : ''} × ${formatCOP(it.unitPrice)}`}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-sans text-sm text-soft-black">
                  {formatCOP(it.qty * it.unitPrice)}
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
      )}

      {linkedExpenses.length > 0 && (
        <div className="divide-y divide-border border border-dashed border-border">
          {linkedExpenses.map((x) => (
            <div key={x.id} className="flex items-center justify-between gap-3 px-3 py-2">
              <div className="min-w-0">
                <p className="font-sans text-sm text-soft-black truncate">{x.concept}</p>
                <p className="font-sans text-xs text-muted">Gasto ligado · {formatDate(x.date)}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-sans text-sm text-soft-black">{formatCOP(x.amount)}</span>
                {onDeleteLinkedExpense && (
                  <button
                    type="button"
                    onClick={() => onDeleteLinkedExpense(x)}
                    className="font-sans text-xs text-red-500 hover:text-red-700"
                    aria-label="Eliminar gasto"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3 bg-[#f7f5f2] p-3">
        <div className="flex gap-2">
          {(Object.keys(COST_KIND_LABEL) as CostKind[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`flex-1 py-2 font-sans text-xs uppercase tracking-widest border transition-colors ${
                kind === k
                  ? 'bg-soft-black text-white border-soft-black'
                  : 'bg-white text-muted border-border hover:border-soft-black'
              }`}
            >
              {COST_KIND_LABEL[k]}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
          {kind === 'material' ? (
            <>
              <div className="flex-1">
                <label className={Lbl}>Material</label>
                <select
                  className={Input}
                  value={pickId}
                  onChange={(e) => setPickId(e.target.value)}
                >
                  <option value="">
                    {materials.length
                      ? 'Seleccionar material...'
                      : 'Crea materiales en la pestaña Costos'}
                  </option>
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} — {formatCOP(m.unitPrice)}/{m.unit}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:w-36">
                <label className={Lbl}>Cantidad ({picked ? unitLabel[picked.unit] : '—'})</label>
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
            </>
          ) : (
            <>
              <div className="flex-1">
                <label className={Lbl}>Concepto</label>
                <input
                  className={Input}
                  value={concept}
                  onChange={(e) => setConcept(e.target.value)}
                  placeholder={kind === 'labor' ? 'Ej: Confección taller' : 'Ej: Bordado, empaque'}
                />
              </div>
              <div className="sm:w-40">
                <label className={Lbl}>Monto (COP)</label>
                <input
                  type="number"
                  min={0}
                  className={Input}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="25000"
                />
              </div>
            </>
          )}
          <button type="button" onClick={addItem} disabled={!canAdd} className={BtnPrimary}>
            Agregar
          </button>
        </div>
      </div>

      <p className="font-sans text-sm text-soft-black">
        Costo total de la prenda: <strong>{formatCOP(total)}</strong>
      </p>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   COSTOS POR PRODUCTO
══════════════════════════════════════════════════════════ */

function ProductCostsSection({
  products,
  materials,
  expenses,
  onProductsChange,
  onExpensesChange,
}: {
  products: Product[];
  materials: Material[];
  expenses: Expense[];
  onProductsChange: (p: Product[]) => void;
  onExpensesChange: (e: Expense[]) => void;
}) {
  const [expConcept, setExpConcept] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(todayISO());
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('taller');
  const [addingExpense, setAddingExpense] = useState(false);
  const [productId, setProductId] = useState('');
  const [items, setItems] = useState<CostItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);

  const product = products.find((p) => p.id === productId);
  const linked = expenses.filter((x) => x.productId === productId);
  const total = itemsTotal(items) + linked.reduce((sum, x) => sum + x.amount, 0);

  function selectProduct(id: string) {
    setProductId(id);
    setItems(products.find((p) => p.id === id)?.costItems ?? []);
    setDirty(false);
    setSaved(false);
  }

  async function handleAddExpense() {
    if (!product || !expConcept.trim() || !Number(expAmount)) return;
    setAddingExpense(true);
    try {
      const data = {
        date: expDate,
        concept: expConcept.trim(),
        category: expCategory,
        amount: Number(expAmount),
        productId: product.id,
        productName: product.name,
      };
      const id = await addExpense(data);
      onExpensesChange([{ id, ...data }, ...expenses].sort((a, b) => b.date.localeCompare(a.date)));
      setExpConcept('');
      setExpAmount('');
    } finally {
      setAddingExpense(false);
    }
  }

  async function handleDeleteExpense(x: Expense) {
    if (!confirm(`¿Eliminar el gasto "${x.concept}"?`)) return;
    await deleteExpense(x.id);
    onExpensesChange(expenses.filter((e) => e.id !== x.id));
  }

  async function handleSave() {
    if (!product) return;
    setSaving(true);
    try {
      const cost = itemsTotal(items);
      await updateProduct(product.id, { costItems: items, cost });
      onProductsChange(
        products.map((p) => (p.id === product.id ? { ...p, costItems: items, cost } : p))
      );
      setDirty(false);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-5">
      <div>
        <h2 className="font-heading text-2xl text-soft-black mb-1">Costos por producto</h2>
        <p className="font-sans text-xs text-muted">
          Elige una prenda y agrega todas sus líneas de costo: tela, insumos, mano de obra u otros.
          Los gastos que ligues a esta prenda en la sección Gastos también se suman a su costo.
        </p>
      </div>

      <div className="bg-white p-5 shadow-sm space-y-4">
        <div>
          <label className={Lbl}>Producto</label>
          <select
            className={Input}
            value={productId}
            onChange={(e) => selectProduct(e.target.value)}
          >
            <option value="">Seleccionar producto...</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.sku ? `${p.sku} · ` : ''}
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {product && (
          <>
            <ProductCostEditor
              materials={materials}
              items={items}
              linkedExpenses={linked}
              onDeleteLinkedExpense={handleDeleteExpense}
              onItemsChange={(next) => {
                setItems(next);
                setDirty(true);
              }}
            />

            <div className="space-y-3 border border-border p-3">
              <p className="font-sans text-xs uppercase tracking-widest text-muted">
                Agregar gasto a esta prenda
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  className={`${Input} sm:col-span-2`}
                  value={expConcept}
                  onChange={(e) => setExpConcept(e.target.value)}
                  placeholder="Concepto (ej: Confección taller)"
                />
                <input
                  type="number"
                  min={0}
                  className={Input}
                  value={expAmount}
                  onChange={(e) => setExpAmount(e.target.value)}
                  placeholder="Monto COP"
                />
                <input
                  type="date"
                  className={Input}
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <select
                  className={`${Input} sm:w-56`}
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddExpense}
                  disabled={addingExpense || !expConcept.trim() || !Number(expAmount)}
                  className={BtnPrimary}
                >
                  {addingExpense ? '...' : 'Agregar gasto'}
                </button>
              </div>
            </div>
            {product.price ? (
              <p className="font-sans text-xs text-muted">
                Precio de venta {formatCOP(product.price)} · utilidad estimada{' '}
                <span className="text-soft-black">{formatCOP(product.price - total)}</span> (
                {Math.round(((product.price - total) / product.price) * 100)}%)
              </p>
            ) : null}
            <div className="flex items-center gap-3">
              <button onClick={handleSave} disabled={saving || !dirty} className={BtnPrimary}>
                {saving ? '...' : 'Guardar costos'}
              </button>
              {saved && <span className="font-sans text-xs text-green-700">✓ Guardado</span>}
              {dirty && !saved && (
                <span className="font-sans text-xs text-amber-700">Cambios sin guardar</span>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
