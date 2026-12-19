export type CostUnit = 'metro' | 'unidad';

/**
 * Una línea de costo de un producto: lo que costó algo de ESE producto.
 * - Sin cantidad: qty = 1 y unitPrice = lo que costó (ej: confección 25.000).
 * - Con cantidad: qty = lo que usa ESTA prenda (metros o unidades) y unitPrice = total pagado ÷
 *   cantidad comprada, así el costo de la línea siempre es qty × unitPrice.
 * `kind` y `materialId` son de una versión anterior; se conservan solo para datos viejos.
 */
export interface CostItem {
  name: string;
  unit?: CostUnit;
  qty: number;
  unitPrice: number;
  /** Datos de la compra, si se ingresaron: cuánto costó en total y cuánto se compró (ej: 540.000 por 30 m). */
  purchaseTotal?: number;
  purchaseQty?: number;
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
  /** true = costo constante (mismo monto en cada prenda). */
  constant?: boolean;
  products: number;
  total: number;
  /** Cantidad acumulada por unidad (solo líneas que la tienen). */
  quantities: Partial<Record<CostUnit, { qty: number; total: number }>>;
}

interface WithCosts {
  id: string;
  categoryId?: string;
  costItems?: CostItem[];
}

/**
 * Costo constante: el mismo monto por cada prenda (mano de obra, bolsa de empaque, marquilla...).
 * Sin categoryId aplica a todas las prendas; con categoryId solo a esa categoría.
 */
export interface FixedCost {
  id: string;
  name: string;
  /** Costo por prenda (siempre calculado: monto fijo, o compra por lote ÷ unidades × unidades por prenda). */
  amount: number;
  categoryId?: string;
  /** Datos de la compra por lote, si se ingresó así (ej: 500 bolsas por 100.000). */
  purchaseTotal?: number;
  purchaseQty?: number;
  /** Unidades del lote que gasta cada prenda (ej: 1 bolsa por prenda). */
  perGarmentQty?: number;
}

export function fixedCostsFor(product: { categoryId?: string }, fixed: FixedCost[]): FixedCost[] {
  return fixed.filter((f) => !f.categoryId || f.categoryId === product.categoryId);
}

export function fixedTotal(product: { categoryId?: string }, fixed: FixedCost[]): number {
  return fixedCostsFor(product, fixed).reduce((sum, f) => sum + f.amount, 0);
}

/** Costo total de una prenda = costos variables propios + costos constantes que le aplican. */
export function productTotalCost(
  product: { categoryId?: string; costItems?: CostItem[] },
  fixed: FixedCost[]
): number {
  return itemsTotal(product.costItems) + fixedTotal(product, fixed);
}

/** Junta las líneas con el mismo nombre en todos los productos y las suma. */
export function groupCosts(products: WithCosts[], fixed: FixedCost[] = []): CostGroup[] {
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
  // Los costos constantes se suman una vez por cada prenda a la que aplican.
  for (const f of fixed) {
    const count = products.filter((p) => !f.categoryId || f.categoryId === p.categoryId).length;
    if (count === 0) continue;
    groups.set('const:' + f.id, {
      key: 'const:' + f.id,
      name: f.name,
      constant: true,
      products: count,
      total: f.amount * count,
      quantities: {},
      ids: new Set(),
    });
  }
  return Array.from(groups.values())
    .map(({ ids, ...g }) => ({ ...g, products: g.constant ? g.products : ids.size }))
    .sort((a, b) => b.total - a.total);
}

/** Nombres ya usados en otros productos, para sugerirlos y que coincidan. */
export function knownCostNames(products: WithCosts[]): string[] {
  return groupCosts(products).map((g) => g.name);
}

/** Material guardado (tela por metro, insumo por unidad) que se puede enlazar a productos. */
export interface Material {
  id: string;
  name: string;
  unit: CostUnit;
  /** Precio por metro o unidad (siempre calculado: directo, o total pagado ÷ cantidad comprada). */
  unitPrice: number;
  /** Datos de la compra por lote, si se ingresó así (ej: rollo de 30 m por 540.000). */
  purchaseTotal?: number;
  purchaseQty?: number;
}
