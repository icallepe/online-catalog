import {
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Sale } from './types';

export async function createSaleAndMarkSold(
  sale: Omit<Sale, 'id' | 'createdAt'>,
  productId: string
): Promise<void> {
  await runTransaction(db, async (tx) => {
    const productRef = doc(db, 'products', productId);
    const productSnap = await tx.get(productRef);

    if (!productSnap.exists()) throw new Error('Producto no encontrado');

    const currentStock: number = productSnap.data().stock ?? 1;
    const newStock = Math.max(0, currentStock - 1);

    const saleRef = doc(collection(db, 'sales'));
    const saleData = Object.fromEntries(
      Object.entries({ ...sale, createdAt: Timestamp.now() }).filter(([, v]) => v !== undefined)
    );
    tx.set(saleRef, saleData);

    tx.update(productRef, {
      stock: newStock,
      available: newStock > 0,
      updatedAt: Timestamp.now(),
    });
  });
}

export async function updateSale(id: string, data: Partial<Omit<Sale, 'id'>>): Promise<void> {
  await updateDoc(doc(db, 'sales', id), data);
}

export async function getSales(): Promise<Sale[]> {
  const q = query(collection(db, 'sales'), orderBy('createdAt', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((snap) => {
    const data = snap.data();
    return {
      id: snap.id,
      ...data,
      createdAt: data.createdAt?.toDate?.().toISOString() ?? data.createdAt,
    } as Sale;
  });
}
