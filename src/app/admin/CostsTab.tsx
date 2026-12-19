'use client';

import { useState } from 'react';
import { addMaterial, deleteMaterial, updateMaterial } from '@/features/costs/api';
import { updateProduct } from '@/features/products/api';
import type { Product } from '@/features/products/types';
import {
  COST_KIND_LABEL,
  type CostItem,
  type CostKind,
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

const unitLabel: Record<MaterialUnit, string> = { metro: 'm', unidad: 'und' };

/* ══════════════════════════════════════════════════════════
   PESTAÑA COSTOS
══════════════════════════════════════════════════════════ */

export default function CostsTab({
  products,
  materials,
  onProductsChange,
  onMaterialsChange,
}: {
  products: Product[];
  materials: Material[];
  onProductsChange: (p: Product[]) => void;
  onMaterialsChange: (m: Material[]) => void;
}) {
  return (
    <div className="space-y-12">
      <ProductCostsSection
        products={products}
        materials={materials}
        onProductsChange={onProductsChange}
      />
      <MaterialsSection
        products={products}
        materials={materials}
        onChange={onMaterialsChange}
        onProductsChange={onProductsChange}
      />
    </div>
  );
}

/* ── Materiales ── */

function MaterialsSection({
  products,
  materials,
  onChange,
  onProductsChange,
}: {
  products: Product[];
  materials: Material[];
  onChange: (m: Material[]) => void;
  onProductsChange: (p: Product[]) => void;
}) {
  const [linkProductId, setLinkProductId] = useState('');
  const [linkQty, setLinkQty] = useState('');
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

      // Si se eligió un producto, el material entra como línea de costo de esa prenda.
      const target = products.find((p) => p.id === linkProductId);
      if (target && Number(linkQty) > 0) {
        const item: CostItem = {
          kind: 'material',
          materialId: id,
          name: data.name,
          unit: data.unit,
          qty: Number(linkQty),
          unitPrice: data.unitPrice,
        };
        const costItems = [...(target.costItems ?? []), item];
        const cost = itemsTotal(costItems);
        await updateProduct(target.id, { costItems, cost });
        onProductsChange(products.map((p) => (p.id === target.id ? { ...p, costItems, cost } : p)));
      }

      setName('');
      setUnitPrice('');
      setLinkQty('');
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
          <div>
            <label className={Lbl}>Ligar a un producto (opcional)</label>
            <select
              className={Input}
              value={linkProductId}
              onChange={(e) => setLinkProductId(e.target.value)}
            >
              <option value="">— Solo crear el material —</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku ? `${p.sku} · ` : ''}
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          {linkProductId && (
            <div>
              <label className={Lbl}>
                Cantidad que usa la prenda ({unit === 'metro' ? 'm' : 'und'})
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                className={Input}
                value={linkQty}
                onChange={(e) => setLinkQty(e.target.value)}
                required
                placeholder="1.5"
              />
            </div>
          )}
        </div>
        <button type="submit" disabled={saving || !name.trim()} className={BtnPrimary}>
          {saving ? '...' : linkProductId ? 'Agregar y ligar a la prenda' : 'Agregar material'}
        </button>
      </form>
    </section>
  );
}

/* ══════════════════════════════════════════════════════════
   EDITOR DE COSTOS DE UNA PRENDA (varias líneas)
══════════════════════════════════════════════════════════ */

export function ProductCostEditor({
  materials,
  items,
  onItemsChange,
}: {
  materials: Material[];
  items: CostItem[];
  onItemsChange: (items: CostItem[]) => void;
}) {
  const [kind, setKind] = useState<CostKind>('material');
  const [pickId, setPickId] = useState('');
  const [qty, setQty] = useState('');
  const [concept, setConcept] = useState('');
  const [amount, setAmount] = useState('');

  const picked = materials.find((m) => m.id === pickId);
  const total = itemsTotal(items);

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
  onProductsChange,
}: {
  products: Product[];
  materials: Material[];
  onProductsChange: (p: Product[]) => void;
}) {
  const [productId, setProductId] = useState('');
  const [items, setItems] = useState<CostItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);

  const product = products.find((p) => p.id === productId);
  const total = itemsTotal(items);

  function selectProduct(id: string) {
    setProductId(id);
    setItems(products.find((p) => p.id === id)?.costItems ?? []);
    setDirty(false);
    setSaved(false);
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
              onItemsChange={(next) => {
                setItems(next);
                setDirty(true);
              }}
            />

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
