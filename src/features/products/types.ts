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
  cadera?: string;
  largo?: string;
  composicion?: string;
  cuidado?: string[];
  available?: boolean;
  stock?: number;
  tipo?: string;
  createdAt?: string;
  updatedAt?: string;
}
