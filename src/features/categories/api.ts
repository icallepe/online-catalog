import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Category } from './types';

export async function getCategories(): Promise<Category[]> {
  const q = query(collection(db, 'categories'), orderBy('order', 'asc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as Category);
}

export async function addCategory(category: Omit<Category, 'id'>): Promise<void> {
  const id = category.slug;
  await setDoc(doc(db, 'categories', id), {
    ...category,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
}

export async function updateCategory(
  id: string,
  data: Partial<Omit<Category, 'id'>>
): Promise<void> {
  await updateDoc(doc(db, 'categories', id), { ...data, updatedAt: Timestamp.now() });
}

export async function deleteCategory(id: string): Promise<void> {
  await deleteDoc(doc(db, 'categories', id));
}
