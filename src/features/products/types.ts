import type { CostItem } from '@/features/costs/types';

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  categoryId: string;
  price?: number;
  images: string[];
  thumbnail?: string;
  contactWhatsapp?: string;
  contactEmail?: string;
  status: 'active' | 'draft';
  sku?: string;
  badge?: string;
  tallas?: string;
  cadera?: string | null;
  largo?: string | null;
  composicion?: string;
  cuidado?: string[];
  available?: boolean;
  stock?: number;
  tipo?: string;
  /** Materiales usados (tela por metro, insumos por unidad). */
  costItems?: CostItem[];
  /** Obsoleto: la mano de obra ahora es una línea en costItems. */
  laborCost?: number;
  /** Costo de producción = suma de las líneas de costItems (no incluye gastos ligados). */
  cost?: number;
  createdAt?: string;
  updatedAt?: string;
}
