import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { FixedCost, Material } from './types';

export async function getMaterials(): Promise<Material[]> {
  const snapshot = await getDocs(query(collection(db, 'materials'), orderBy('name', 'asc')));
  return snapshot.docs.map((snap) => ({ id: snap.id, ...snap.data() }) as Material);
}

export async function addMaterial(data: Omit<Material, 'id'>): Promise<string> {
  const ref = await addDoc(collection(db, 'materials'), {
    ...data,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  return ref.id;
}

export async function updateMaterial(
  id: string,
  data: Partial<Omit<Material, 'id'>>
): Promise<void> {
  await updateDoc(doc(db, 'materials', id), { ...data, updatedAt: Timestamp.now() });
}

export async function deleteMaterial(id: string): Promise<void> {
  await deleteDoc(doc(db, 'materials', id));
}

/* ── Costos constantes (mismo monto por prenda) ── */

export async function getFixedCosts(): Promise<FixedCost[]> {
  const snapshot = await getDocs(query(collection(db, 'fixedCosts'), orderBy('name', 'asc')));
  return snapshot.docs.map((snap) => ({ id: snap.id, ...snap.data() }) as FixedCost);
}

export async function addFixedCost(data: Omit<FixedCost, 'id'>): Promise<string> {
  const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
  const ref = await addDoc(collection(db, 'fixedCosts'), {
    ...clean,
    createdAt: Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
  return ref.id;
}

export async function updateFixedCost(
  id: string,
  data: Partial<Omit<FixedCost, 'id'>>
): Promise<void> {
  await updateDoc(doc(db, 'fixedCosts', id), { ...data, updatedAt: Timestamp.now() });
}

export async function deleteFixedCost(id: string): Promise<void> {
  await deleteDoc(doc(db, 'fixedCosts', id));
}
