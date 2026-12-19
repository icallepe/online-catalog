'use client';

import { useState } from 'react';
import {
  addExpense,
  addMaterial,
  deleteExpense,
  deleteMaterial,
  updateMaterial,
} from '@/features/costs/api';
import {
  EXPENSE_CATEGORIES,
  type CostItem,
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
  materials,
  expenses,
  onMaterialsChange,
  onExpensesChange,
}: {
  materials: Material[];
  expenses: Expense[];
  onMaterialsChange: (m: Material[]) => void;
  onExpensesChange: (e: Expense[]) => void;
}) {
  return (
    <div className="space-y-12">
      <MaterialsSection materials={materials} onChange={onMaterialsChange} />
      <ExpensesSection expenses={expenses} onChange={onExpensesChange} />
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
  expenses,
  onChange,
}: {
  expenses: Expense[];
  onChange: (e: Expense[]) => void;
}) {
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
      const data = {
        date,
        concept: concept.trim(),
        category,
        amount: Number(amount),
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
        <h2 className="font-heading text-2xl text-soft-black mb-1">Gastos generales</h2>
        <p className="font-sans text-xs text-muted">
          Lo que no es de una prenda en particular: envíos, publicidad, empaques, taller. La tela y
          los insumos de cada prenda van en su costo de producción, no aquí, para no contarlos dos
          veces.
        </p>
      </div>

      <form onSubmit={handleAdd} className="bg-white p-5 shadow-sm space-y-4">
        <h3 className="font-sans text-xs uppercase tracking-widest text-muted">Nuevo gasto</h3>
        {error && <p className="font-sans text-xs text-red-600 bg-red-50 px-3 py-2">{error}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
   EDITOR DE COSTO POR PRENDA (usado en el formulario de producto)
══════════════════════════════════════════════════════════ */

export function ProductCostEditor({
  materials,
  items,
  laborCost,
  onItemsChange,
  onLaborChange,
}: {
  materials: Material[];
  items: CostItem[];
  laborCost: string;
  onItemsChange: (items: CostItem[]) => void;
  onLaborChange: (v: string) => void;
}) {
  const [pickId, setPickId] = useState('');
  const [qty, setQty] = useState('');

  const picked = materials.find((m) => m.id === pickId);
  const total = itemsTotal(items) + (Number(laborCost) || 0);

  function addItem() {
    if (!picked || !Number(qty)) return;
    const item: CostItem = {
      materialId: picked.id,
      name: picked.name,
      unit: picked.unit,
      qty: Number(qty),
      unitPrice: picked.unitPrice,
    };
    onItemsChange([...items, item]);
    setPickId('');
    setQty('');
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
                  {it.qty} {unitLabel[it.unit]} × {formatCOP(it.unitPrice)}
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

      <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
        <div className="flex-1">
          <label className={Lbl}>Material</label>
          <select className={Input} value={pickId} onChange={(e) => setPickId(e.target.value)}>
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
        <button
          type="button"
          onClick={addItem}
          disabled={!picked || !Number(qty)}
          className={BtnPrimary}
        >
          Agregar
        </button>
      </div>

      <div>
        <label className={Lbl}>Mano de obra / taller (COP)</label>
        <input
          type="number"
          min={0}
          className={Input}
          value={laborCost}
          onChange={(e) => onLaborChange(e.target.value)}
          placeholder="25000"
        />
      </div>

      <p className="font-sans text-sm text-soft-black">
        Costo total de la prenda: <strong>{formatCOP(total)}</strong>
      </p>
    </div>
  );
}
