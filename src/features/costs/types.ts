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

/** Línea de costo dentro de un producto. Guarda copia del precio al momento de guardar. */
export interface CostItem {
  materialId: string;
  name: string;
  unit: MaterialUnit;
  qty: number;
  unitPrice: number;
}

// El material de cada prenda va en su costo de producción, no aquí (evita contarlo dos veces).
export type ExpenseCategory = 'taller' | 'envio' | 'publicidad' | 'empaque' | 'otro';

export interface Expense {
  id: string;
  date: string;
  concept: string;
  category: ExpenseCategory;
  amount: number;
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
