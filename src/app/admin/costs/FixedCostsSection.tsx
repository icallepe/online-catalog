'use client';

import { useState } from 'react';
import { addFixedCost, deleteFixedCost, updateFixedCost } from '@/features/costs/api';
import type { Category } from '@/features/categories/types';
import type { FixedCost } from '@/features/costs/types';
import {
  BtnDanger,
  BtnLink,
  BtnPrimary,
  Input,
  Lbl,
  PurchaseFields,
  emptyPurchase,
  formatCOP,
  formatQty,
  purchaseFrom,
  purchaseUnitPrice,
  purchaseValid,
  type PurchaseValue,
} from './shared';

interface FixedCostFormValue {
  name: string;
  categoryId: string;
  price: PurchaseValue;
  perGarmentQty: string;
}

function emptyForm(): FixedCostFormValue {
  return { name: '', categoryId: '', price: emptyPurchase(), perGarmentQty: '1' };
}

function formFrom(f: FixedCost): FixedCostFormValue {
  return {
    name: f.name,
    categoryId: f.categoryId ?? '',
    price: purchaseFrom(
      f.purchaseTotal && f.purchaseQty ? f.purchaseTotal / f.purchaseQty : f.amount,
      f.purchaseTotal,
      f.purchaseQty
    ),
    perGarmentQty: String(f.perGarmentQty ?? 1),
  };
}

/** Costo por prenda: monto fijo, o (total ÷ unidades compradas) × unidades por prenda. */
function perGarmentAmount(v: FixedCostFormValue): number {
  const unit = purchaseUnitPrice(v.price);
  return v.price.mode === 'lot' ? unit * (Number(v.perGarmentQty) || 0) : unit;
}

function formValid(v: FixedCostFormValue): boolean {
  return (
    !!v.name.trim() &&
    purchaseValid(v.price) &&
    (v.price.mode === 'direct' || Number(v.perGarmentQty) > 0)
  );
}

function toData(v: FixedCostFormValue): Omit<FixedCost, 'id'> {
  const lot = v.price.mode === 'lot';
  return {
    name: v.name.trim(),
    amount: perGarmentAmount(v),
    categoryId: v.categoryId || undefined,
    purchaseTotal: lot ? Number(v.price.lotTotal) : undefined,
    purchaseQty: lot ? Number(v.price.lotQty) : undefined,
    perGarmentQty: lot ? Number(v.perGarmentQty) : undefined,
  };
}

/* ── Formulario (sirve para crear y para editar) ── */

function FixedCostForm({
  categories,
  value,
  onChange,
  onSubmit,
  submitLabel,
  busy,
}: {
  categories: Category[];
  value: FixedCostFormValue;
  onChange: (v: FixedCostFormValue) => void;
  onSubmit: () => void;
  submitLabel: string;
  busy: boolean;
}) {
  const lot = value.price.mode === 'lot';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className={Lbl}>Nombre</label>
          <input
            className={Input}
            value={value.name}
            onChange={(e) => onChange({ ...value, name: e.target.value })}
            placeholder="Ej: Mano de obra, Bolsa de empaque"
          />
        </div>
        <div>
          <label className={Lbl}>Aplica a</label>
          <select
            className={Input}
            value={value.categoryId}
            onChange={(e) => onChange({ ...value, categoryId: e.target.value })}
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

      <PurchaseFields
        value={value.price}
        onChange={(price) => onChange({ ...value, price })}
        directToggle="Monto fijo por prenda"
        directLabel="Monto por prenda (COP)"
        lotQtyLabel="Unidades compradas"
        perUnitResult={lot ? 'por unidad' : 'por prenda'}
      />

      {lot && (
        <div className="max-w-xs">
          <label className={Lbl}>Unidades que gasta cada prenda</label>
          <input
            type="number"
            min={0}
            step="0.01"
            className={Input}
            value={value.perGarmentQty}
            onChange={(e) => onChange({ ...value, perGarmentQty: e.target.value })}
            placeholder="1"
          />
        </div>
      )}

      {formValid(value) && (
        <p className="font-sans text-sm text-soft-black">
          Cada prenda cuesta: <strong>{formatCOP(perGarmentAmount(value))}</strong>
        </p>
      )}

      <button
        type="button"
        onClick={onSubmit}
        disabled={busy || !formValid(value)}
        className={BtnPrimary}
      >
        {busy ? '...' : submitLabel}
      </button>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   SECCIÓN: COSTOS CONSTANTES
   Costos que se suman a cada prenda: mano de obra, empaque, marquillas, tirillas...
══════════════════════════════════════════════════════════ */

export default function FixedCostsSection({
  categories,
  fixedCosts,
  onChange,
}: {
  categories: Category[];
  fixedCosts: FixedCost[];
  onChange: (f: FixedCost[]) => void;
}) {
  const [form, setForm] = useState<FixedCostFormValue>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<FixedCostFormValue>(emptyForm());
  const [editBusy, setEditBusy] = useState(false);

  const categoryName = (id?: string) =>
    id ? (categories.find((c) => c.id === id)?.name ?? id) : 'Todas las prendas';
  const allTotal = fixedCosts.filter((f) => !f.categoryId).reduce((sum, f) => sum + f.amount, 0);

  async function handleAdd() {
    setSaving(true);
    setError('');
    try {
      const data = toData(form);
      const id = await addFixedCost(data);
      onChange([...fixedCosts, { id, ...data }].sort((a, b) => a.name.localeCompare(b.name)));
      setForm(emptyForm());
    } catch {
      setError('No se pudo guardar. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  async function handleEdit(f: FixedCost) {
    setEditBusy(true);
    try {
      const data = toData(editForm);
      await updateFixedCost(f.id, data);
      onChange(fixedCosts.map((x) => (x.id === f.id ? { id: f.id, ...data } : x)));
      setEditingId(null);
    } finally {
      setEditBusy(false);
    }
  }

  async function handleDelete(f: FixedCost) {
    if (!confirm(`¿Eliminar el costo constante "${f.name}"? Dejará de sumarse a las prendas.`))
      return;
    await deleteFixedCost(f.id);
    onChange(fixedCosts.filter((x) => x.id !== f.id));
  }

  return (
    <section className="space-y-6 max-w-3xl">
      <p className="font-sans text-xs text-muted">
        Costos que tiene cada prenda sin importar cuál sea: mano de obra, bolsa de empaque, tirilla,
        marquilla. Si compraste un lote (por ejemplo 500 bolsas por 100.000), anota el total y las
        unidades y el sistema calcula lo que cuesta cada una. Se suman solos al costo de cada
        producto, y si cambias un valor se actualiza en todas las prendas.
      </p>

      <div className="bg-white shadow-sm divide-y divide-border">
        {fixedCosts.length === 0 && (
          <p className="font-sans text-sm text-muted px-4 py-5">
            Aún no hay costos constantes. Agrega el primero abajo.
          </p>
        )}
        {fixedCosts.map((f) => (
          <div key={f.id}>
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="font-sans text-sm text-soft-black">{f.name}</p>
                <p className="font-sans text-xs text-muted">
                  {categoryName(f.categoryId)}
                  {f.purchaseTotal && f.purchaseQty
                    ? ` · Compra: ${formatQty(f.purchaseQty)} und por ${formatCOP(f.purchaseTotal)} · ${formatQty(f.perGarmentQty ?? 1)} por prenda`
                    : ''}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-sans text-sm text-soft-black">
                  {formatCOP(f.amount)} por prenda
                </span>
                <button
                  onClick={() => {
                    if (editingId === f.id) {
                      setEditingId(null);
                    } else {
                      setEditingId(f.id);
                      setEditForm(formFrom(f));
                    }
                  }}
                  className={BtnLink}
                >
                  {editingId === f.id ? 'Cancelar' : 'Editar'}
                </button>
                <button onClick={() => handleDelete(f)} className={BtnDanger}>
                  Eliminar
                </button>
              </div>
            </div>
            {editingId === f.id && (
              <div className="border-t border-border px-4 py-4 bg-[#f7f5f2]/50">
                <FixedCostForm
                  categories={categories}
                  value={editForm}
                  onChange={setEditForm}
                  onSubmit={() => handleEdit(f)}
                  submitLabel="Guardar cambios"
                  busy={editBusy}
                />
              </div>
            )}
          </div>
        ))}
        {fixedCosts.length > 0 && (
          <div className="flex items-center justify-between px-4 py-3 bg-[#f7f5f2]">
            <p className="font-sans text-xs uppercase tracking-widest text-muted">
              Constantes que aplican a todas las prendas
            </p>
            <p className="font-sans text-sm text-soft-black">{formatCOP(allTotal)} por prenda</p>
          </div>
        )}
      </div>

      <div className="bg-white p-5 shadow-sm space-y-4">
        <h3 className="font-sans text-xs uppercase tracking-widest text-muted">
          Nuevo costo constante
        </h3>
        {error && <p className="font-sans text-xs text-red-600 bg-red-50 px-3 py-2">{error}</p>}
        <FixedCostForm
          categories={categories}
          value={form}
          onChange={setForm}
          onSubmit={handleAdd}
          submitLabel="Agregar costo constante"
          busy={saving}
        />
      </div>
    </section>
  );
}
