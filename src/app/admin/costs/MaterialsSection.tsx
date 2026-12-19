'use client';

import { useState } from 'react';
import { addMaterial, deleteMaterial, updateMaterial } from '@/features/costs/api';
import { updateProduct } from '@/features/products/api';
import type { Product } from '@/features/products/types';
import {
  UNIT_LABEL,
  itemsTotal,
  lineTotal,
  type CostItem,
  type CostUnit,
  type Material,
} from '@/features/costs/types';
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
  purchaseLotData,
  purchaseUnitPrice,
  purchaseValid,
  type PurchaseValue,
} from './shared';

const unitPlural: Record<CostUnit, string> = { metro: 'metros', unidad: 'unidades' };

/** Guarda las líneas de costo de un producto y devuelve el producto actualizado. */
async function saveCostItems(product: Product, costItems: CostItem[]): Promise<Product> {
  const cost = itemsTotal(costItems);
  await updateProduct(product.id, { costItems, cost });
  return { ...product, costItems, cost };
}

function lineFor(material: Material, qty: number): CostItem {
  return {
    name: material.name,
    unit: material.unit,
    qty,
    unitPrice: material.unitPrice,
    materialId: material.id,
    ...(material.purchaseTotal && material.purchaseQty
      ? { purchaseTotal: material.purchaseTotal, purchaseQty: material.purchaseQty }
      : {}),
  };
}

function PriceFields({
  unit,
  value,
  onChange,
}: {
  unit: CostUnit;
  value: PurchaseValue;
  onChange: (v: PurchaseValue) => void;
}) {
  return (
    <PurchaseFields
      value={value}
      onChange={onChange}
      directToggle={`Sé el precio por ${unit}`}
      directLabel={`Precio por ${unit} (COP)`}
      lotQtyLabel={`Cantidad comprada (${unitPlural[unit]})`}
      perUnitResult={`por ${unit}`}
    />
  );
}

/* ══════════════════════════════════════════════════════════
   SECCIÓN: MATERIALES
   Telas (por metro) e insumos (por unidad) que se enlazan a los productos.
══════════════════════════════════════════════════════════ */

export default function MaterialsSection({
  products,
  materials,
  onMaterialsChange,
  onProductsChange,
}: {
  products: Product[];
  materials: Material[];
  onMaterialsChange: (m: Material[]) => void;
  onProductsChange: (p: Product[]) => void;
}) {
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<CostUnit>('metro');
  const [price, setPrice] = useState<PurchaseValue>(emptyPurchase());
  const [linkProductId, setLinkProductId] = useState('');
  const [linkQty, setLinkQty] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const linkProduct = products.find((p) => p.id === linkProductId);
  const wantsLink = !!linkProductId;
  const canSubmit = !!name.trim() && purchaseValid(price) && (!wantsLink || Number(linkQty) > 0);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    setError('');
    try {
      const data = {
        name: name.trim(),
        unit,
        unitPrice: purchaseUnitPrice(price),
        ...purchaseLotData(price),
      };
      const id = await addMaterial(data);
      const material: Material = { id, ...data };
      onMaterialsChange([...materials, material].sort((a, b) => a.name.localeCompare(b.name)));

      if (linkProduct) {
        const updated = await saveCostItems(linkProduct, [
          ...(linkProduct.costItems ?? []),
          lineFor(material, Number(linkQty)),
        ]);
        onProductsChange(products.map((p) => (p.id === updated.id ? updated : p)));
      }

      setName('');
      setPrice(emptyPurchase());
      setLinkQty('');
    } catch {
      setError('No se pudo guardar. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-6 max-w-3xl">
      <p className="font-sans text-xs text-muted">
        Telas e insumos que cambian de una prenda a otra. Créalos una vez con su precio (o con lo
        que pagaste por el lote) y enlázalos a los productos que los usan. Si cambias el precio,
        puedes actualizar todos los productos enlazados.
      </p>

      <form onSubmit={handleCreate} className="bg-white p-5 shadow-sm space-y-4">
        <h3 className="font-sans text-xs uppercase tracking-widest text-muted">Nuevo material</h3>
        {error && <p className="font-sans text-xs text-red-600 bg-red-50 px-3 py-2">{error}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className={Lbl}>Nombre</label>
            <input
              className={Input}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Lino blanco, Botones nácar"
            />
          </div>
          <div>
            <label className={Lbl}>Se mide en</label>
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

        <PriceFields unit={unit} value={price} onChange={setPrice} />

        <div className="border-t border-border pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className={Lbl}>Enlazar a un producto (opcional)</label>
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
          {wantsLink && (
            <div>
              <label className={Lbl}>Cantidad que usa ({UNIT_LABEL[unit]})</label>
              <input
                type="number"
                min={0}
                step="0.01"
                className={Input}
                value={linkQty}
                onChange={(e) => setLinkQty(e.target.value)}
                placeholder="1.5"
              />
            </div>
          )}
        </div>

        <button type="submit" disabled={saving || !canSubmit} className={BtnPrimary}>
          {saving ? '...' : wantsLink ? 'Crear y enlazar al producto' : 'Crear material'}
        </button>
      </form>

      <div className="space-y-3">
        {materials.length === 0 && (
          <p className="font-sans text-sm text-muted">Aún no hay materiales creados.</p>
        )}
        {materials.map((m) => (
          <MaterialCard
            key={m.id}
            material={m}
            products={products}
            materials={materials}
            onMaterialsChange={onMaterialsChange}
            onProductsChange={onProductsChange}
          />
        ))}
      </div>
    </section>
  );
}

/* ── Un material: precio, productos enlazados y enlazar más ── */

function MaterialCard({
  material,
  products,
  materials,
  onMaterialsChange,
  onProductsChange,
}: {
  material: Material;
  products: Product[];
  materials: Material[];
  onMaterialsChange: (m: Material[]) => void;
  onProductsChange: (p: Product[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState<PurchaseValue>(
    purchaseFrom(material.unitPrice, material.purchaseTotal, material.purchaseQty)
  );
  const [linkProductId, setLinkProductId] = useState('');
  const [linkQty, setLinkQty] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const linked = products
    .map((p) => ({
      product: p,
      lines: (p.costItems ?? []).filter((i) => i.materialId === material.id),
    }))
    .filter((x) => x.lines.length > 0);
  const linkedIds = new Set(linked.map((x) => x.product.id));
  const available = products.filter((p) => !linkedIds.has(p.id));

  function replaceProducts(updated: Product[]) {
    const byId = new Map(updated.map((p) => [p.id, p]));
    onProductsChange(products.map((p) => byId.get(p.id) ?? p));
  }

  async function handleSavePrice() {
    if (!purchaseValid(price)) return;
    const newPrice = purchaseUnitPrice(price);
    setBusy(true);
    setMessage('');
    try {
      const lot = purchaseLotData(price);
      await updateMaterial(material.id, {
        unitPrice: newPrice,
        purchaseTotal: lot.purchaseTotal,
        purchaseQty: lot.purchaseQty,
      });
      onMaterialsChange(
        materials.map((x) =>
          x.id === material.id
            ? {
                ...x,
                unitPrice: newPrice,
                purchaseTotal: lot.purchaseTotal,
                purchaseQty: lot.purchaseQty,
              }
            : x
        )
      );

      if (linked.length > 0 && newPrice !== material.unitPrice) {
        const update = confirm(
          `Cambiaste el precio de "${material.name}". ¿Actualizar también el costo de los ${linked.length} producto(s) enlazados? ` +
            'Los productos ya vendidos conservan el costo con el que se vendieron.'
        );
        if (update) {
          const updated = await Promise.all(
            linked.map(({ product }) =>
              saveCostItems(
                product,
                (product.costItems ?? []).map((i) =>
                  i.materialId === material.id ? { ...i, unitPrice: newPrice } : i
                )
              )
            )
          );
          replaceProducts(updated);
          setMessage(`Precio actualizado en ${updated.length} producto(s).`);
        }
      }
      setEditing(false);
    } catch {
      setMessage('No se pudo actualizar el precio.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLink() {
    const target = products.find((p) => p.id === linkProductId);
    if (!target || !(Number(linkQty) > 0)) return;
    setBusy(true);
    setMessage('');
    try {
      const updated = await saveCostItems(target, [
        ...(target.costItems ?? []),
        lineFor(material, Number(linkQty)),
      ]);
      replaceProducts([updated]);
      setLinkProductId('');
      setLinkQty('');
    } catch {
      setMessage('No se pudo enlazar. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  async function handleUnlink(product: Product) {
    if (!confirm(`¿Quitar "${material.name}" del costo de "${product.name}"?`)) return;
    setBusy(true);
    setMessage('');
    try {
      const updated = await saveCostItems(
        product,
        (product.costItems ?? []).filter((i) => i.materialId !== material.id)
      );
      replaceProducts([updated]);
    } catch {
      setMessage('No se pudo quitar. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    const extra = linked.length
      ? ` Los ${linked.length} producto(s) enlazados conservan su costo, pero quedarán sin enlace.`
      : '';
    if (!confirm(`¿Eliminar el material "${material.name}"?${extra}`)) return;
    setBusy(true);
    try {
      await deleteMaterial(material.id);
      onMaterialsChange(materials.filter((x) => x.id !== material.id));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <p className="font-sans text-sm text-soft-black">{material.name}</p>
          <p className="font-sans text-xs text-muted">
            {linked.length === 0
              ? 'Sin productos enlazados'
              : `Enlazado a ${linked.length} producto(s)`}
            {material.purchaseTotal && material.purchaseQty
              ? ` · Compra: ${formatQty(material.purchaseQty)} ${unitPlural[material.unit]} por ${formatCOP(material.purchaseTotal)}`
              : ''}
          </p>
        </div>

        <div className="flex items-center gap-4">
          <span className="font-sans text-sm text-soft-black">
            {formatCOP(material.unitPrice)} / {material.unit}
          </span>
          <button onClick={() => setEditing((e) => !e)} className={BtnLink}>
            {editing ? 'Cancelar' : 'Editar precio'}
          </button>
          <button onClick={() => setOpen((o) => !o)} className={BtnLink}>
            {open ? 'Cerrar' : 'Productos'}
          </button>
        </div>
      </div>

      {message && <p className="px-4 pb-3 font-sans text-xs text-muted">{message}</p>}

      {editing && (
        <div className="border-t border-border px-4 py-4 space-y-3">
          <PriceFields unit={material.unit} value={price} onChange={setPrice} />
          <button
            onClick={handleSavePrice}
            disabled={busy || !purchaseValid(price)}
            className={BtnPrimary}
          >
            {busy ? '...' : 'Guardar precio'}
          </button>
        </div>
      )}

      {open && (
        <div className="border-t border-border px-4 py-4 space-y-4">
          {linked.length > 0 && (
            <div className="divide-y divide-border border border-border">
              {linked.map(({ product, lines }) => {
                const qty = lines.reduce((s, i) => s + i.qty, 0);
                const total = lines.reduce((s, i) => s + lineTotal(i), 0);
                return (
                  <div
                    key={product.id}
                    className="flex items-center justify-between gap-3 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="font-sans text-sm text-soft-black truncate">{product.name}</p>
                      <p className="font-sans text-xs text-muted">
                        {formatQty(qty)} {UNIT_LABEL[material.unit]} · {formatCOP(total)}
                      </p>
                    </div>
                    <button
                      onClick={() => handleUnlink(product)}
                      disabled={busy}
                      className={BtnDanger}
                    >
                      Quitar
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {available.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_8rem_auto] gap-3 sm:items-end">
              <div>
                <label className={Lbl}>Enlazar a un producto</label>
                <select
                  className={Input}
                  value={linkProductId}
                  onChange={(e) => setLinkProductId(e.target.value)}
                >
                  <option value="">Seleccionar producto...</option>
                  {available.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku ? `${p.sku} · ` : ''}
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={Lbl}>Cantidad ({UNIT_LABEL[material.unit]})</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className={Input}
                  value={linkQty}
                  onChange={(e) => setLinkQty(e.target.value)}
                  placeholder="1.5"
                />
              </div>
              <button
                onClick={handleLink}
                disabled={busy || !linkProductId || !(Number(linkQty) > 0)}
                className={BtnPrimary}
              >
                Enlazar
              </button>
            </div>
          )}

          <button onClick={handleDelete} disabled={busy} className={BtnDanger}>
            Eliminar material
          </button>
        </div>
      )}
    </div>
  );
}
