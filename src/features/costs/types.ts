export type MaterialUnit = 'metro' | 'unidad';
export type MaterialCategory = 'tela' | 'insumo' | 'otro';

/** Catálogo de materiales: telas (precio por metro) e insumos (precio por unidad). */
export interface Material {
  id: string;
  name: string;
  category: MaterialCategory;
  unit: MaterialUnit;
  unitPrice: number;
  notes?: string;
}

export type CostKind = 'material' | 'labor' | 'other';

/**
 * Línea de costo dentro de un producto. Un producto puede tener varias.
 * - material: qty (metros/unidades) × precio por unidad, con copia del precio al guardar.
 * - labor / other: monto fijo (qty = 1, unitPrice = monto).
 * `kind` ausente = material (líneas guardadas antes de que existiera el campo).
 */
export interface CostItem {
  kind?: CostKind;
  materialId?: string;
  name: string;
  unit?: MaterialUnit;
  qty: number;
  unitPrice: number;
}

export const COST_KIND_LABEL: Record<CostKind, string> = {
  material: 'Material',
  labor: 'Mano de obra',
  other: 'Otro',
};

export type ExpenseCategory = 'taller' | 'envio' | 'publicidad' | 'empaque' | 'otro';

/**
 * Gasto. Con `productId` cuenta como costo de esa prenda (se suma cuando se vende);
 * sin `productId` es un gasto general del negocio.
 */
export interface Expense {
  id: string;
  date: string;
  concept: string;
  category: ExpenseCategory;
  amount: number;
  productId?: string;
  productName?: string;
  notes?: string;
  createdAt?: string;
}

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'taller', label: 'Taller / maquila' },
  { value: 'envio', label: 'Envíos' },
  { value: 'publicidad', label: 'Publicidad' },
  { value: 'empaque', label: 'Empaque' },
  { value: 'otro', label: 'Otro' },
];

export function itemsTotal(items: CostItem[] | undefined): number {
  return (items ?? []).reduce((sum, i) => sum + i.qty * i.unitPrice, 0);
}

/** Total de gastos ligados a un producto. */
export function linkedExpensesTotal(productId: string, expenses: Expense[]): number {
  return expenses.filter((x) => x.productId === productId).reduce((sum, x) => sum + x.amount, 0);
}
