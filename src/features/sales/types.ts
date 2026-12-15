export interface Sale {
  id: string;
  productId: string;
  productName: string;
  productSku?: string;
  price: number;
  channel: 'whatsapp' | 'presencial';
  paymentMethod: 'transferencia' | 'efectivo';
  paymentStatus: 'pagado' | 'pendiente';
  date: string;
  paymentDate?: string;
  buyerName?: string;
  sellerName?: string;
  notes?: string;
  createdAt?: string;
}
