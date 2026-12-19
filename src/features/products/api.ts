import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '@/lib/firebase';
import type { Product } from './types';

export async function getActiveProducts(): Promise<Product[]> {
  const q = query(collection(db, 'products'), where('status', '==', 'active'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as Product);
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const q = query(
    collection(db, 'products'),
    where('slug', '==', slug),
    where('status', '==', 'active')
  );
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;
  const d = snapshot.docs[0];
  return { id: d.id, ...d.data() } as Product;
}

export async function getActiveProductSlugs(): Promise<string[]> {
  const products = await getActiveProducts();
  return products.map((p) => p.slug);
}

export async function getAllProductsForAdmin(): Promise<Product[]> {
  const q = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as Product);
}

export async function setProductAvailability(id: string, available: boolean): Promise<void> {
  await updateDoc(doc(db, 'products', id), { available, updatedAt: Timestamp.now() });
}

export async function adjustStock(id: string, newStock: number): Promise<void> {
  await updateDoc(doc(db, 'products', id), {
    stock: newStock,
    available: newStock > 0,
    updatedAt: Timestamp.now(),
  });
}

export function subscribeToActiveProducts(callback: (products: Product[]) => void): () => void {
  const q = query(collection(db, 'products'), where('status', '==', 'active'));
  return onSnapshot(q, (snapshot) => {
    callback(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as Product));
  });
}

/**
 * Quita los undefined. Un null significa 'borrar este campo': eso solo se puede al actualizar
 * (deleteField no está permitido en addDoc), así que al crear el campo simplemente se omite.
 */
function normalizeForFirestore(
  obj: Record<string, unknown>,
  mode: 'create' | 'update' = 'update'
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(obj)
      .filter(([, v]) => v !== undefined && !(mode === 'create' && v === null))
      .map(([k, v]) => [k, v === null ? deleteField() : v])
  );
}

export async function createProduct(
  data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const docRef = await addDoc(
    collection(db, 'products'),
    normalizeForFirestore(
      {
        ...data,
        available: true,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      },
      'create'
    )
  );
  return docRef.id;
}

export async function updateProduct(
  id: string,
  data: Partial<Omit<Product, 'id' | 'createdAt'>>
): Promise<void> {
  await updateDoc(
    doc(db, 'products', id),
    normalizeForFirestore({ ...data, updatedAt: Timestamp.now() })
  );
}

export async function deleteProduct(id: string): Promise<void> {
  await deleteDoc(doc(db, 'products', id));
}

export async function uploadProductImages(files: File[]): Promise<string[]> {
  return Promise.all(
    files.map(async (file) => {
      const path = `products/${Date.now()}-${file.name.replace(/\s+/g, '_')}`;
      const storageRef = ref(storage, path);
      await uploadBytes(storageRef, file);
      return getDownloadURL(storageRef);
    })
  );
}
