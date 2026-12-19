export type CostUnit = 'metro' | 'unidad';

/**
 * Una línea de costo de un producto: lo que costó algo de ESE producto.
 * - Sin cantidad: qty = 1 y unitPrice = lo que costó (ej: confección 25.000).
 * - Con cantidad: qty (metros o unidades) y unitPrice = costo ÷ cantidad,
 *   así el costo total de la línea siempre es qty × unitPrice.
 * `kind` y `materialId` son de una versión anterior; se conservan solo para datos viejos.
 */
export interface CostItem {
  name: string;
  unit?: CostUnit;
  qty: number;
  unitPrice: number;
  kind?: string;
  materialId?: string;
}

export const UNIT_LABEL: Record<CostUnit, string> = { metro: 'm', unidad: 'und' };

export function lineTotal(item: CostItem): number {
  return Math.round(item.qty * item.unitPrice);
}

export function itemsTotal(items: CostItem[] | undefined): number {
  return (items ?? []).reduce((sum, i) => sum + lineTotal(i), 0);
}

/** Normaliza un nombre para encontrar coincidencias: sin tildes, mayúsculas ni espacios de más. */
export function normalizeConcept(name: string): string {
  return name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
}

export interface CostGroup {
  key: string;
  name: string;
  products: number;
  total: number;
  /** Cantidad acumulada por unidad (solo líneas que la tienen). */
  quantities: Partial<Record<CostUnit, { qty: number; total: number }>>;
}

interface WithCosts {
  id: string;
  costItems?: CostItem[];
}

/** Junta las líneas con el mismo nombre en todos los productos y las suma. */
export function groupCosts(products: WithCosts[]): CostGroup[] {
  const groups = new Map<string, CostGroup & { ids: Set<string> }>();
  for (const p of products) {
    for (const item of p.costItems ?? []) {
      const key = normalizeConcept(item.name);
      if (!key) continue;
      let g = groups.get(key);
      if (!g) {
        g = { key, name: item.name.trim(), products: 0, total: 0, quantities: {}, ids: new Set() };
        groups.set(key, g);
      }
      g.ids.add(p.id);
      const t = lineTotal(item);
      g.total += t;
      if (item.unit) {
        const q = g.quantities[item.unit] ?? { qty: 0, total: 0 };
        q.qty += item.qty;
        q.total += t;
        g.quantities[item.unit] = q;
      }
    }
  }
  return Array.from(groups.values())
    .map(({ ids, ...g }) => ({ ...g, products: ids.size }))
    .sort((a, b) => b.total - a.total);
}

/** Nombres ya usados en otros productos, para sugerirlos y que coincidan. */
export function knownCostNames(products: WithCosts[]): string[] {
  return groupCosts(products).map((g) => g.name);
}
