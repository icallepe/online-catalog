'use client';

export const Input =
  'w-full border border-border px-3 py-2.5 font-sans text-sm text-soft-black bg-white focus:outline-none focus:border-soft-black';
export const Lbl = 'block font-sans text-xs uppercase tracking-widest text-muted mb-1.5';
export const BtnPrimary =
  'bg-soft-black text-white px-5 py-2.5 font-sans text-xs uppercase tracking-widest hover:bg-soft-black/80 disabled:opacity-40 transition-colors';
export const BtnLink =
  'font-sans text-xs uppercase tracking-widest text-muted hover:text-soft-black transition-colors';
export const BtnDanger =
  'font-sans text-xs uppercase tracking-widest text-red-500 hover:text-red-700 disabled:opacity-40 transition-colors';
export const Th = 'px-4 py-3 font-sans text-xs uppercase tracking-widest text-muted';

export function formatCOP(amount: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    currencyDisplay: 'code',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatQty(n: number) {
  return new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 }).format(n);
}

/* ══════════════════════════════════════════════════════════
   PRECIO DIRECTO O COMPRA POR LOTE
   - Directo: ya sé cuánto cuesta cada unidad.
   - Lote: pagué un total por una cantidad (500 bolsas por 100.000);
     el sistema calcula lo que cuesta cada una.
══════════════════════════════════════════════════════════ */

export type PurchaseMode = 'direct' | 'lot';

export interface PurchaseValue {
  mode: PurchaseMode;
  /** Precio por unidad (modo directo). */
  unitPrice: string;
  /** Total pagado por el lote (modo lote). */
  lotTotal: string;
  /** Cantidad comprada en el lote (modo lote). */
  lotQty: string;
}

export function emptyPurchase(): PurchaseValue {
  return { mode: 'direct', unitPrice: '', lotTotal: '', lotQty: '' };
}

export function purchaseFrom(
  unitPrice: number,
  purchaseTotal?: number,
  purchaseQty?: number
): PurchaseValue {
  return purchaseTotal && purchaseQty
    ? {
        mode: 'lot',
        unitPrice: String(unitPrice),
        lotTotal: String(purchaseTotal),
        lotQty: String(purchaseQty),
      }
    : { mode: 'direct', unitPrice: String(unitPrice), lotTotal: '', lotQty: '' };
}

/** Precio por unidad calculado (0 si faltan datos). */
export function purchaseUnitPrice(v: PurchaseValue): number {
  if (v.mode === 'direct') {
    const n = Number(v.unitPrice);
    return v.unitPrice !== '' && n >= 0 ? n : 0;
  }
  const total = Number(v.lotTotal);
  const qty = Number(v.lotQty);
  return total >= 0 && qty > 0 && v.lotTotal !== '' ? total / qty : 0;
}

export function purchaseValid(v: PurchaseValue): boolean {
  return v.mode === 'direct'
    ? v.unitPrice !== '' && Number(v.unitPrice) >= 0
    : v.lotTotal !== '' && Number(v.lotTotal) >= 0 && Number(v.lotQty) > 0;
}

/** Datos del lote para guardar (undefined si se ingresó precio directo). */
export function purchaseLotData(v: PurchaseValue): {
  purchaseTotal?: number;
  purchaseQty?: number;
} {
  return v.mode === 'lot'
    ? { purchaseTotal: Number(v.lotTotal), purchaseQty: Number(v.lotQty) }
    : {};
}

export function PurchaseFields({
  value,
  onChange,
  directToggle,
  directLabel,
  lotQtyLabel,
  perUnitResult,
}: {
  value: PurchaseValue;
  onChange: (v: PurchaseValue) => void;
  /** Texto del botón de precio directo. */
  directToggle: string;
  /** Etiqueta del campo de precio directo. */
  directLabel: string;
  /** Etiqueta de la cantidad comprada. */
  lotQtyLabel: string;
  /** Cómo se llama el resultado calculado (ej: 'por bolsa'). */
  perUnitResult: string;
}) {
  const unit = purchaseUnitPrice(value);
  const set = (patch: Partial<PurchaseValue>) => onChange({ ...value, ...patch });

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {(
          [
            ['direct', directToggle],
            ['lot', 'Compré un lote'],
          ] as [PurchaseMode, string][]
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            onClick={() => set({ mode: m })}
            className={`flex-1 py-2 font-sans text-xs uppercase tracking-widest border transition-colors ${
              value.mode === m
                ? 'bg-soft-black text-white border-soft-black'
                : 'bg-white text-muted border-border hover:border-soft-black'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {value.mode === 'direct' ? (
        <div>
          <label className={Lbl}>{directLabel}</label>
          <input
            type="number"
            min={0}
            className={Input}
            value={value.unitPrice}
            onChange={(e) => set({ unitPrice: e.target.value })}
            placeholder="18000"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={Lbl}>Total pagado (COP)</label>
            <input
              type="number"
              min={0}
              className={Input}
              value={value.lotTotal}
              onChange={(e) => set({ lotTotal: e.target.value })}
              placeholder="100000"
            />
          </div>
          <div>
            <label className={Lbl}>{lotQtyLabel}</label>
            <input
              type="number"
              min={0}
              step="0.01"
              className={Input}
              value={value.lotQty}
              onChange={(e) => set({ lotQty: e.target.value })}
              placeholder="500"
            />
          </div>
        </div>
      )}

      {purchaseValid(value) && (
        <p className="font-sans text-xs text-muted">
          Resultado:{' '}
          <span className="text-soft-black">
            {formatCOP(unit)} {perUnitResult}
          </span>
        </p>
      )}
    </div>
  );
}
