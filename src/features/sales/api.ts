import {
  collection,
  doc,
  getDocs,
  query,
  orderBy,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Sale } from './types';

export async function createSaleAndMarkSold(
  sale: Omit<Sale, 'id' | 'createdAt'>,
  productId: string
): Promise<void> {
  const batch = writeBatch(db);

  const saleRef = doc(collection(db, 'sales'));
  batch.set(saleRef, { ...sale, createdAt: Timestamp.now() });

  const productRef = doc(db, 'products', productId);
  batch.update(productRef, { available: false, updatedAt: Timestamp.now() });

  await batch.commit();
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
