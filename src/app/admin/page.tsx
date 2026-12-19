'use client';

import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import {
  getAllProductsForAdmin,
  adjustStock,
  createProduct,
  updateProduct,
  deleteProduct,
  uploadProductImages,
} from '@/features/products/api';
import { getCategories, addCategory, deleteCategory } from '@/features/categories/api';
import { createSaleAndMarkSold, getSales, updateSale } from '@/features/sales/api';
import { getFixedCosts, getMaterials } from '@/features/costs/api';
import {
  fixedCostsFor,
  itemsTotal,
  knownCostNames,
  productTotalCost,
  type CostItem,
  type FixedCost,
  type Material,
} from '@/features/costs/types';
import type { Product } from '@/features/products/types';
import type { Category } from '@/features/categories/types';
import type { Sale } from '@/features/sales/types';
import CostsTab from './costs/CostsTab';
import { ProductCostEditor } from './costs/ProductCostsSection';

type Tab = 'products' | 'new-sale' | 'summary' | 'costs' | 'categories';

/* ══════════════════════════════════════════════════════════
   TOP LEVEL
══════════════════════════════════════════════════════════ */

export default function AdminPage() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthLoading(false);
    });
  }, []);

  if (authLoading)
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f5f2]">
        <span className="font-sans text-xs uppercase tracking-widest text-muted">Cargando...</span>
      </div>
    );

  if (!user) return <LoginForm />;
  return <Dashboard user={user} />;
}

/* ══════════════════════════════════════════════════════════
   LOGIN
══════════════════════════════════════════════════════════ */

function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch {
      setError('Correo o contraseña incorrectos.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f7f5f2] px-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-white p-8 shadow-sm space-y-5">
        <div>
          <h1 className="font-heading text-3xl text-soft-black">PIERA</h1>
          <p className="font-sans text-xs text-muted uppercase tracking-widest mt-1">
            Panel de administración
          </p>
        </div>
        {error && <p className="font-sans text-xs text-red-600 bg-red-50 px-3 py-2">{error}</p>}
        <div className="space-y-3">
          <input
            type="email"
            placeholder="Correo"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full border border-border px-3 py-2.5 font-sans text-sm focus:outline-none focus:border-soft-black"
          />
          <input
            type="password"
            placeholder="Contraseña"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full border border-border px-3 py-2.5 font-sans text-sm focus:outline-none focus:border-soft-black"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-soft-black text-white py-3 font-sans text-xs uppercase tracking-widest hover:bg-soft-black/80 disabled:opacity-50 transition-colors"
        >
          {loading ? 'Entrando...' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   DASHBOARD
══════════════════════════════════════════════════════════ */

function Dashboard({ user }: { user: User }) {
  const [tab, setTab] = useState<Tab>('products');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [fixedCosts, setFixedCosts] = useState<FixedCost[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getAllProductsForAdmin(),
      getCategories(),
      getSales(),
      getMaterials().catch(() => [] as Material[]),
      getFixedCosts().catch(() => [] as FixedCost[]),
    ]).then(([p, c, s, m, f]) => {
      setProducts(p);
      setCategories(c);
      setSales(s);
      setMaterials(m);
      setFixedCosts(f);
      setLoading(false);
    });
  }, []);

  async function handleAdjustStock(productId: string, newStock: number) {
    await adjustStock(productId, newStock);
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, stock: newStock, available: newStock > 0 } : p))
    );
  }

  async function handleNewSale(sale: Omit<Sale, 'id' | 'createdAt'>) {
    await createSaleAndMarkSold(sale, sale.productId);
    // Reload from Firestore to guarantee UI is in sync
    const [freshProducts, freshSales] = await Promise.all([getAllProductsForAdmin(), getSales()]);
    setProducts(freshProducts);
    setSales(freshSales);
  }

  async function handleMarkPaid(sale: Sale, paymentDate: string) {
    await updateSale(sale.id, { paymentStatus: 'pagado', paymentDate });
    setSales((prev) =>
      prev.map((s) => (s.id === sale.id ? { ...s, paymentStatus: 'pagado', paymentDate } : s))
    );
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'products', label: 'Inventario' },
    { key: 'new-sale', label: 'Registrar venta' },
    { key: 'summary', label: 'Resumen' },
    { key: 'costs', label: 'Costos' },
    { key: 'categories', label: 'Productos' },
  ];

  return (
    <div className="min-h-screen bg-[#f7f5f2]">
      <header className="bg-white border-b border-border px-6 py-4 flex items-center justify-between">
        <span className="font-heading text-2xl text-soft-black">PIERA Admin</span>
        <div className="flex items-center gap-5">
          <span className="font-sans text-xs text-muted hidden sm:inline">{user.email}</span>
          <button
            onClick={() => signOut(auth)}
            className="font-sans text-xs uppercase tracking-widest text-muted hover:text-soft-black transition-colors"
          >
            Salir
          </button>
        </div>
      </header>

      <nav className="bg-white border-b border-border px-6 flex gap-6 overflow-x-auto">
        {tabs.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`py-3 font-sans text-xs uppercase tracking-widest border-b-2 whitespace-nowrap transition-colors ${
              tab === key
                ? 'border-soft-black text-soft-black'
                : 'border-transparent text-muted hover:text-soft-black'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        {loading ? (
          <p className="font-sans text-sm text-muted">Cargando...</p>
        ) : (
          <>
            {tab === 'products' && (
              <ProductsTab
                products={products}
                categories={categories}
                materials={materials}
                fixedCosts={fixedCosts}
                onProductsChange={setProducts}
                onAdjustStock={handleAdjustStock}
              />
            )}
            {tab === 'new-sale' && (
              <NewSaleTab
                products={products.filter((p) => p.status === 'active')}
                fixedCosts={fixedCosts}
                onSubmit={handleNewSale}
              />
            )}
            {tab === 'summary' && (
              <SummaryTab
                sales={sales}
                products={products}
                fixedCosts={fixedCosts}
                onMarkPaid={handleMarkPaid}
              />
            )}
            {tab === 'costs' && (
              <CostsTab
                products={products}
                materials={materials}
                categories={categories}
                fixedCosts={fixedCosts}
                onProductsChange={setProducts}
                onMaterialsChange={setMaterials}
                onFixedCostsChange={setFixedCosts}
              />
            )}
            {tab === 'categories' && (
              <CategoriesTab categories={categories} onCategoriesChange={setCategories} />
            )}
          </>
        )}
      </main>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   PRODUCTOS TAB
══════════════════════════════════════════════════════════ */

type ProductsView = 'list' | 'form';

function ProductsTab({
  products,
  categories,
  materials,
  fixedCosts,
  onProductsChange,
  onAdjustStock,
}: {
  products: Product[];
  categories: Category[];
  materials: Material[];
  fixedCosts: FixedCost[];
  onProductsChange: (p: Product[]) => void;
  onAdjustStock: (productId: string, newStock: number) => Promise<void>;
}) {
  const [view, setView] = useState<ProductsView>('list');
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  function openCreate() {
    setEditing(null);
    setView('form');
  }

  function openEdit(product: Product) {
    setEditing(product);
    setView('form');
  }

  async function handleDelete(product: Product) {
    if (!confirm(`¿Eliminar "${product.name}"? Esta acción no se puede deshacer.`)) return;
    setDeleting(product.id);
    await deleteProduct(product.id);
    onProductsChange(products.filter((p) => p.id !== product.id));
    setDeleting(null);
  }

  async function handleToggleStatus(product: Product) {
    const next = product.status === 'active' ? 'draft' : 'active';
    await updateProduct(product.id, { status: next });
    onProductsChange(products.map((p) => (p.id === product.id ? { ...p, status: next } : p)));
  }

  async function handleSave(
    data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>,
    files: File[],
    slotKinds: Array<'existing' | 'new'>
  ) {
    // Upload new files first (in slot order)
    const uploadedUrls = files.length > 0 ? await uploadProductImages(files) : [];

    // Rebuild final image array in the user's chosen order
    let eIdx = 0,
      nIdx = 0;
    const imageUrls: string[] = [];
    for (const kind of slotKinds) {
      if (kind === 'existing') {
        const url = (data.images ?? [])[eIdx++];
        if (url) imageUrls.push(url);
      } else {
        const url = uploadedUrls[nIdx++];
        if (url) imageUrls.push(url);
      }
    }

    const stockNum = Number(data.stock ?? 1);
    const payload = {
      ...data,
      images: imageUrls,
      thumbnail: imageUrls[0] ?? data.thumbnail,
      stock: stockNum,
      available: stockNum > 0,
    };

    if (editing) {
      await updateProduct(editing.id, payload);
      onProductsChange(products.map((p) => (p.id === editing.id ? { ...p, ...payload } : p)));
    } else {
      const id = await createProduct(payload);
      onProductsChange([{ id, ...payload } as Product, ...products]);
    }

    setView('list');
    setEditing(null);
  }

  if (view === 'form') {
    return (
      <ProductForm
        product={editing}
        categories={categories}
        costNames={knownCostNames(products)}
        materials={materials}
        fixedCosts={fixedCosts}
        existingSkus={products.map((p) => p.sku).filter(Boolean) as string[]}
        onSave={handleSave}
        onCancel={() => {
          setView('list');
          setEditing(null);
        }}
      />
    );
  }

  const active = products.filter((p) => p.status === 'active');
  const drafts = products.filter((p) => p.status === 'draft');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-heading text-2xl text-soft-black">Productos</h2>
          <p className="font-sans text-xs text-muted mt-0.5">
            {active.length} publicados · {drafts.length} borradores
          </p>
        </div>
        <button
          onClick={openCreate}
          className="bg-soft-black text-white px-5 py-2.5 font-sans text-xs uppercase tracking-widest hover:bg-soft-black/80 transition-colors"
        >
          + Nuevo producto
        </button>
      </div>

      <div className="bg-white shadow-sm overflow-x-auto">
        <table className="w-full min-w-[780px]">
          <thead className="bg-[#f7f5f2]">
            <tr>
              <th className="px-4 py-3 text-left font-sans text-xs uppercase tracking-widest text-muted">
                Producto
              </th>
              <th className="px-4 py-3 text-right font-sans text-xs uppercase tracking-widest text-muted">
                Precio
              </th>
              <th className="px-4 py-3 text-right font-sans text-xs uppercase tracking-widest text-muted">
                Costo
              </th>
              <th className="px-4 py-3 text-center font-sans text-xs uppercase tracking-widest text-muted">
                Publicación
              </th>
              <th className="px-4 py-3 text-center font-sans text-xs uppercase tracking-widest text-muted">
                Stock
              </th>
              <th className="px-4 py-3 text-center font-sans text-xs uppercase tracking-widest text-muted">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {products.map((product) => (
              <ProductRow
                key={product.id}
                product={product}
                totalCost={productTotalCost(product, fixedCosts)}
                deleting={deleting === product.id}
                onEdit={() => openEdit(product)}
                onDelete={() => handleDelete(product)}
                onToggleStatus={() => handleToggleStatus(product)}
                onAdjustStock={onAdjustStock}
              />
            ))}
            {products.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center font-sans text-sm text-muted">
                  No hay productos. Crea el primero.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ProductRow({
  product,
  totalCost,
  deleting,
  onEdit,
  onDelete,
  onToggleStatus,
  onAdjustStock,
}: {
  product: Product;
  totalCost: number;
  deleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onToggleStatus: () => void;
  onAdjustStock: (productId: string, newStock: number) => Promise<void>;
}) {
  const currentStock = product.stock ?? 1;
  const [editingStock, setEditingStock] = useState(false);
  const [inputVal, setInputVal] = useState(String(currentStock));
  const [savingStock, setSavingStock] = useState(false);

  async function handleStockSave() {
    const n = Math.max(0, Number(inputVal));
    setSavingStock(true);
    await onAdjustStock(product.id, n);
    setSavingStock(false);
    setEditingStock(false);
  }

  return (
    <tr className="hover:bg-[#f7f5f2]/40 transition-colors">
      <td className="px-4 py-3">
        <p className="font-sans text-sm text-soft-black">{product.name}</p>
        {product.sku && <p className="font-sans text-xs text-muted">{product.sku}</p>}
      </td>
      <td className="px-4 py-3 text-right font-sans text-sm text-soft-black">
        {product.price ? formatCOP(product.price) : '—'}
      </td>
      <td className="px-4 py-3 text-right font-sans text-sm text-soft-black">
        {totalCost > 0 ? (
          <>
            {formatCOP(totalCost)}
            {product.price ? (
              <span className="block font-sans text-xs text-muted">
                Utilidad {formatCOP(product.price - totalCost)}
              </span>
            ) : null}
          </>
        ) : (
          <span className="text-muted">—</span>
        )}
      </td>
      <td className="px-4 py-3 text-center">
        <button
          onClick={onToggleStatus}
          className={`inline-flex items-center gap-1.5 px-3 py-1 font-sans text-xs uppercase tracking-widest transition-colors ${
            product.status === 'active'
              ? 'bg-soft-black/5 text-soft-black hover:bg-soft-black/10'
              : 'bg-[#f0f0f0] text-muted hover:bg-[#e8e8e8]'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${product.status === 'active' ? 'bg-green-500' : 'bg-gray-400'}`}
          />
          {product.status === 'active' ? 'Publicado' : 'Borrador'}
        </button>
      </td>
      <td className="px-4 py-3 text-center">
        {editingStock ? (
          <div className="flex items-center justify-center gap-2">
            <input
              type="number"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              min={0}
              className="w-16 border border-border px-2 py-1 font-sans text-sm text-center focus:outline-none focus:border-soft-black"
              autoFocus
            />
            <button
              onClick={handleStockSave}
              disabled={savingStock}
              className="font-sans text-xs text-soft-black hover:text-soft-black/60 uppercase tracking-widest disabled:opacity-40"
            >
              {savingStock ? '...' : 'OK'}
            </button>
            <button
              onClick={() => {
                setEditingStock(false);
                setInputVal(String(currentStock));
              }}
              className="font-sans text-xs text-muted hover:text-soft-black"
            >
              ✕
            </button>
          </div>
        ) : (
          <button
            onClick={() => {
              setEditingStock(true);
              setInputVal(String(currentStock));
            }}
            className="group flex items-center justify-center gap-2 mx-auto"
          >
            <span
              className={`inline-flex items-center gap-1.5 font-sans text-sm ${
                product.available === false ? 'text-red-500' : 'text-soft-black'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${product.available === false ? 'bg-red-500' : 'bg-green-500'}`}
              />
              {currentStock === 0 ? 'Agotado' : currentStock}
            </span>
            <span className="font-sans text-xs text-muted uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity">
              editar
            </span>
          </button>
        )}
      </td>
      <td className="px-4 py-3">
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={onEdit}
            className="font-sans text-xs text-muted hover:text-soft-black uppercase tracking-widest transition-colors"
          >
            Editar
          </button>
          <button
            onClick={onDelete}
            disabled={deleting}
            className="font-sans text-xs text-red-400 hover:text-red-600 uppercase tracking-widest transition-colors disabled:opacity-40"
          >
            {deleting ? '...' : 'Eliminar'}
          </button>
        </div>
      </td>
    </tr>
  );
}

/* ══════════════════════════════════════════════════════════
   PRODUCT FORM
══════════════════════════════════════════════════════════ */

const COMPOSICION_PREDEFINIDA = [
  '100% Poliéster',
  '100% Algodón',
  '100% Lino',
  '100% Viscosa',
  '95% Poliéster, 5% Elastano',
  '90% Algodón, 10% Elastano',
  '65% Poliéster, 35% Algodón',
  '100% Crochet',
] as const;

const CUIDADO_PREDEFINIDO = [
  'Lavar a mano',
  'Lavar en frío (30°C)',
  'No usar secadora',
  'No usar blanqueador',
  'Planchar a temperatura baja',
  'No planchar',
  'Colgar para secar',
  'Lavar con colores similares',
] as const;

const TIPOS_POR_CATEGORIA: Record<string, string[]> = {
  pantalones: ['Wide Leg', 'Balloon', 'Palazzo', 'Culotte', 'Cargo', 'Baggy', 'Recto', 'Capri'],
  blusas: ['Manga Globo', 'Escote en V', 'Sin Mangas', 'Campesina', 'Crop'],
};

interface FormState {
  name: string;
  slug: string;
  description: string;
  categoryId: string;
  tipo: string;
  price: string;
  sku: string;
  tallas: string;
  cadera: string;
  largo: string;
  composicion: string;
  cuidado: string[];
  cuidadoExtra: string;
  badge: string;
  contactWhatsapp: string;
  status: 'active' | 'draft';
  stock: string;
}

type ImageSlot = { kind: 'existing'; url: string } | { kind: 'new'; file: File; preview: string };

const DEFAULT_FORM: FormState = {
  name: '',
  slug: '',
  description: '',
  categoryId: 'pantalones',
  tipo: '',
  price: '',
  sku: '',
  tallas: 'Talla única',
  cadera: '',
  largo: '',
  composicion: '',
  cuidado: [],
  cuidadoExtra: '',
  badge: '',
  contactWhatsapp: '+573026499648',
  status: 'draft',
  stock: '1',
};

function toFormState(p: Product): FormState {
  return {
    name: p.name,
    slug: p.slug,
    description: p.description,
    categoryId: p.categoryId,
    tipo: p.tipo ?? '',
    price: p.price !== undefined ? String(p.price) : '',
    sku: p.sku ?? '',
    tallas: p.tallas ?? 'Talla única',
    cadera: p.cadera ?? '',
    largo: p.largo ?? '',
    composicion: p.composicion ?? '',
    cuidado: (p.cuidado ?? []).filter((c) =>
      (CUIDADO_PREDEFINIDO as readonly string[]).includes(c)
    ),
    cuidadoExtra: (p.cuidado ?? [])
      .filter((c) => !(CUIDADO_PREDEFINIDO as readonly string[]).includes(c))
      .join(', '),
    badge: p.badge ?? '',
    contactWhatsapp: p.contactWhatsapp ?? '+573026499648',
    status: p.status,
    stock: p.stock !== undefined ? String(p.stock) : '1',
  };
}

function nameToSlug(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

function generateSku(name: string, existingSkus: string[]): string {
  const lower = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  const isBlusas = lower.includes('blusa');

  const panStyles: [string, string][] = [
    ['wide leg', 'WL'],
    ['palazzo', 'PAL'],
    ['balloon', 'BAL'],
    ['baggy', 'BAG'],
    ['cargo', 'CAR'],
    ['recto', 'REC'],
    ['acampanado', 'ACA'],
    ['mom', 'MOM'],
    ['jogger', 'JOG'],
    ['culotte', 'CUL'],
  ];
  const bluStyles: [string, string][] = [
    ['manga globo', 'MGL'],
    ['campesina', 'CAM'],
    ['escote', 'ESC'],
    ['crop', 'CRP'],
    ['sin mangas', 'SML'],
    ['manga larga', 'MLG'],
  ];

  let style = isBlusas ? 'BLU' : 'PAN';
  const styleList = isBlusas ? bluStyles : panStyles;
  for (const [key, code] of styleList) {
    if (lower.includes(key)) {
      style = code;
      break;
    }
  }

  const stop = new Set([
    'con',
    'del',
    'los',
    'las',
    'una',
    'leg',
    'wide',
    'pantalon',
    'blusa',
    'the',
  ]);
  const words = lower
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z]/g, ''))
    .filter((w) => w.length >= 3 && !stop.has(w));
  const last = words[words.length - 1] ?? 'xxx';
  const color = last.slice(0, 3).toUpperCase();

  const prefix = `${style}-${color}-`;
  const taken = existingSkus.filter((s) => s.startsWith(prefix)).length;
  return `${prefix}${String(taken + 1).padStart(3, '0')}`;
}

function ProductForm({
  product,
  categories,
  costNames,
  materials,
  fixedCosts,
  existingSkus,
  onSave,
  onCancel,
}: {
  product: Product | null;
  categories: Category[];
  costNames: string[];
  materials: Material[];
  fixedCosts: FixedCost[];
  existingSkus: string[];
  onSave: (
    data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>,
    files: File[],
    slotKinds: Array<'existing' | 'new'>
  ) => Promise<void>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<FormState>(product ? toFormState(product) : DEFAULT_FORM);
  const [slots, setSlots] = useState<ImageSlot[]>(() =>
    (product?.images ?? []).map((url) => ({ kind: 'existing' as const, url }))
  );
  const [costItems, setCostItems] = useState<CostItem[]>(() => {
    const items = product?.costItems ?? [];
    // Compatibilidad: el campo laborCost único pasó a ser una línea de mano de obra.
    return product?.laborCost && !items.some((i) => i.kind === 'labor')
      ? [...items, { kind: 'labor', name: 'Mano de obra', qty: 1, unitPrice: product.laborCost }]
      : items;
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [slugEdited, setSlugEdited] = useState(!!product);
  const [skuEdited, setSkuEdited] = useState(!!product);
  const fileRef = useRef<HTMLInputElement>(null);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleNameChange(name: string) {
    set('name', name);
    if (!slugEdited) set('slug', nameToSlug(name));
    if (!skuEdited) set('sku', generateSku(name, existingSkus));
  }

  function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    const newSlots: ImageSlot[] = files.map((file) => ({
      kind: 'new',
      file,
      preview: URL.createObjectURL(file),
    }));
    setSlots((prev) => [...prev, ...newSlots]);
    e.target.value = '';
  }

  function removeSlot(index: number) {
    setSlots((prev) => {
      const slot = prev[index];
      if (slot.kind === 'new') URL.revokeObjectURL(slot.preview);
      return prev.filter((_, i) => i !== index);
    });
  }

  function moveSlot(from: number, to: number) {
    if (to < 0 || to >= slots.length) return;
    setSlots((prev) => {
      const arr = [...prev];
      const [item] = arr.splice(from, 1);
      arr.splice(to, 0, item);
      return arr;
    });
  }

  function toggleCuidado(item: string) {
    set(
      'cuidado',
      form.cuidado.includes(item) ? form.cuidado.filter((c) => c !== item) : [...form.cuidado, item]
    );
  }

  async function handleSubmit(e: React.FormEvent, asDraft?: boolean) {
    e.preventDefault();
    setSaving(true);
    setSaveError('');
    try {
      const cleanCuidado = [
        ...form.cuidado,
        ...(form.cuidadoExtra.trim() ? [form.cuidadoExtra.trim()] : []),
      ];
      const stockNum = form.stock ? Number(form.stock) : 1;
      const existingUrls = slots.filter((s) => s.kind === 'existing').map((s) => s.url);
      const newFiles = slots.filter((s) => s.kind === 'new').map((s) => s.file);
      const slotKinds = slots.map((s) => s.kind);
      await onSave(
        {
          name: form.name,
          slug: form.slug,
          description: form.description,
          categoryId: form.categoryId,
          tipo: form.tipo || undefined,
          price: form.price ? Number(form.price) : undefined,
          sku: form.sku || undefined,
          tallas: form.tallas || undefined,
          cadera: form.cadera || null,
          largo: form.largo || null,
          composicion: form.composicion || undefined,
          cuidado: cleanCuidado.length ? cleanCuidado : undefined,
          badge: form.badge || undefined,
          contactWhatsapp: form.contactWhatsapp || undefined,
          costItems,
          laborCost: 0,
          cost: itemsTotal(costItems),
          images: existingUrls,
          thumbnail: existingUrls[0],
          status: asDraft ? 'draft' : form.status,
          stock: stockNum,
          available: stockNum > 0,
        },
        newFiles,
        slotKinds
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error desconocido';
      setSaveError(`No se pudo guardar el producto: ${msg}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={onCancel}
          className="font-sans text-xs uppercase tracking-widest text-muted hover:text-soft-black transition-colors"
        >
          ← Volver
        </button>
        <h2 className="font-heading text-2xl text-soft-black">
          {product ? `Editar: ${product.name}` : 'Nuevo producto'}
        </h2>
      </div>

      <form onSubmit={(e) => handleSubmit(e)} className="space-y-6">
        {/* Información básica */}
        <section className="bg-white p-6 shadow-sm space-y-4">
          <h3 className="font-sans text-xs uppercase tracking-widest text-muted border-b border-border pb-3">
            Información básica
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <Label>Nombre *</Label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => handleNameChange(e.target.value)}
                required
                placeholder={
                  form.categoryId === 'blusas'
                    ? 'Blusa Campesina Lino Blanca'
                    : 'Pantalón Wide Leg Satinado Malva'
                }
                className={Input}
              />
              {form.categoryId === 'pantalones' && (
                <p className="font-sans text-xs text-muted mt-1.5">
                  Formato:{' '}
                  <span className="text-soft-black">Pantalón [Estilo] [Material] [Color]</span>
                  {' · '}Estilos: Wide Leg · Recto · Baggy · Palazzo · Cargo · Culotte
                </p>
              )}
              {form.categoryId === 'blusas' && (
                <p className="font-sans text-xs text-muted mt-1.5">
                  Formato:{' '}
                  <span className="text-soft-black">Blusa [Estilo] [Material] [Color]</span>
                  {' · '}Estilos: Campesina · Manga globo · Escote en V · Sin mangas · Crop
                </p>
              )}
            </div>
            <div>
              <Label>Slug (URL) *</Label>
              <input
                type="text"
                value={form.slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  set('slug', e.target.value);
                }}
                required
                className={Input}
                placeholder="pantalon-wide-leg-malva"
              />
            </div>
            <div>
              <Label>Categoría</Label>
              <select
                value={form.categoryId}
                onChange={(e) => {
                  set('categoryId', e.target.value);
                  set('tipo', '');
                }}
                className={Input}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            {(TIPOS_POR_CATEGORIA[form.categoryId]?.length ?? 0) > 0 && (
              <div>
                <Label>Tipo / Estilo</Label>
                <select
                  value={form.tipo}
                  onChange={(e) => set('tipo', e.target.value)}
                  className={Input}
                >
                  <option value="">— Seleccionar —</option>
                  {(TIPOS_POR_CATEGORIA[form.categoryId] ?? []).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <Label>Precio (COP)</Label>
              <input
                type="number"
                value={form.price}
                onChange={(e) => set('price', e.target.value)}
                min={0}
                placeholder="70000"
                className={Input}
              />
            </div>
            <div>
              <Label>SKU</Label>
              <input
                type="text"
                value={form.sku}
                onChange={(e) => {
                  setSkuEdited(true);
                  set('sku', e.target.value);
                }}
                placeholder="WL-MAL-001"
                className={Input}
              />
              {!skuEdited && form.sku && (
                <p className="font-sans text-xs text-muted mt-1">
                  Autogenerado · edita para cambiar
                </p>
              )}
            </div>
            <div>
              <Label>Talla</Label>
              <input
                type="text"
                value={form.tallas}
                onChange={(e) => set('tallas', e.target.value)}
                placeholder="Talla única"
                className={Input}
              />
            </div>
            <div>
              <Label>Cadera (tallaje)</Label>
              <input
                type="text"
                value={form.cadera}
                onChange={(e) => set('cadera', e.target.value)}
                placeholder="hasta 120 cm"
                className={Input}
              />
            </div>
            <div>
              <Label>Largo (tallaje)</Label>
              <input
                type="text"
                value={form.largo}
                onChange={(e) => set('largo', e.target.value)}
                placeholder="100 cm"
                className={Input}
              />
            </div>
            <div>
              <Label>Unidades en stock *</Label>
              <input
                type="number"
                value={form.stock}
                onChange={(e) => set('stock', e.target.value)}
                min={0}
                required
                placeholder="1"
                className={Input}
              />
              <p className="font-sans text-xs text-muted mt-1">
                Al llegar a 0 el producto se marca como agotado automáticamente.
              </p>
            </div>
          </div>

          <div>
            <Label>Descripción *</Label>
            <textarea
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              required
              rows={4}
              className={`${Input} resize-none`}
            />
          </div>

          {/* Composición */}
          <div>
            <Label>Composición</Label>
            <div className="flex flex-wrap gap-2 mt-1.5">
              {COMPOSICION_PREDEFINIDA.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => set('composicion', form.composicion === opt ? '' : opt)}
                  className={`px-3 py-1.5 font-sans text-xs border transition-colors ${
                    form.composicion === opt
                      ? 'bg-soft-black text-white border-soft-black'
                      : 'border-border text-muted hover:border-soft-black hover:text-soft-black'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            {!(COMPOSICION_PREDEFINIDA as readonly string[]).includes(form.composicion) && (
              <input
                type="text"
                value={form.composicion}
                onChange={(e) => set('composicion', e.target.value)}
                placeholder="Otra composición (opcional)"
                className={`${Input} mt-2`}
              />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Badge</Label>
              <input
                type="text"
                value={form.badge}
                onChange={(e) => set('badge', e.target.value)}
                placeholder="Nuevo, Últimas unidades…"
                className={Input}
              />
            </div>
            <div>
              <Label>WhatsApp de contacto</Label>
              <input
                type="text"
                value={form.contactWhatsapp}
                onChange={(e) => set('contactWhatsapp', e.target.value)}
                placeholder="+573026499648"
                className={Input}
              />
            </div>
          </div>
        </section>

        {/* Cuidado */}
        <section className="bg-white p-6 shadow-sm space-y-4">
          <h3 className="font-sans text-xs uppercase tracking-widest text-muted border-b border-border pb-3">
            Instrucciones de cuidado
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-6">
            {CUIDADO_PREDEFINIDO.map((item) => (
              <label key={item} className="flex items-center gap-2.5 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={form.cuidado.includes(item)}
                  onChange={() => toggleCuidado(item)}
                  className="w-3.5 h-3.5 accent-soft-black"
                />
                <span className="font-sans text-sm text-soft-black group-hover:text-soft-black/70 transition-colors">
                  {item}
                </span>
              </label>
            ))}
          </div>
          <div>
            <label className="block font-sans text-xs uppercase tracking-widest text-muted mb-1.5">
              Otra instrucción (opcional)
            </label>
            <input
              type="text"
              value={form.cuidadoExtra}
              onChange={(e) => set('cuidadoExtra', e.target.value)}
              placeholder="Ej: Lavar por separado la primera vez"
              className={Input}
            />
          </div>
        </section>

        {/* Costo de producción */}
        <section className="bg-white p-6 shadow-sm space-y-4">
          <h3 className="font-sans text-xs uppercase tracking-widest text-muted border-b border-border pb-3">
            Costo de producción (solo admin)
          </h3>
          <ProductCostEditor
            items={costItems}
            suggestions={costNames}
            materials={materials}
            fixedItems={fixedCostsFor({ categoryId: form.categoryId }, fixedCosts)}
            onItemsChange={setCostItems}
          />
        </section>

        {/* Imágenes */}
        <section className="bg-white p-6 shadow-sm space-y-4">
          <h3 className="font-sans text-xs uppercase tracking-widest text-muted border-b border-border pb-3">
            Imágenes
          </h3>

          {slots.length > 0 && (
            <div className="space-y-2">
              {slots.map((slot, i) => {
                const imgUrl = slot.kind === 'existing' ? slot.url : slot.preview;
                const isFirst = i === 0;
                return (
                  <div
                    key={imgUrl}
                    className={`flex items-center gap-3 p-2 border ${isFirst ? 'border-soft-black bg-soft-black/[0.03]' : 'border-border'}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imgUrl} alt="" className="w-16 h-16 object-cover flex-shrink-0" />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-sans text-xs font-medium text-soft-black">
                          Foto {i + 1}
                        </span>
                        {isFirst && (
                          <span className="font-sans text-[10px] uppercase tracking-widest bg-soft-black text-white px-1.5 py-0.5">
                            Catálogo · Home
                          </span>
                        )}
                        {slot.kind === 'new' && (
                          <span className="font-sans text-[10px] text-muted uppercase tracking-widest">
                            Sin guardar
                          </span>
                        )}
                      </div>
                      {!isFirst && (
                        <p className="font-sans text-[10px] text-muted mt-0.5">
                          Detalle del producto
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => moveSlot(i, i - 1)}
                        disabled={i === 0}
                        title={i === 1 ? 'Hacer principal (catálogo)' : 'Subir'}
                        className="w-7 h-7 flex items-center justify-center font-sans text-sm text-muted hover:text-soft-black disabled:opacity-20 transition-colors border border-border hover:border-soft-black disabled:hover:border-border"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSlot(i, i + 1)}
                        disabled={i === slots.length - 1}
                        title="Bajar"
                        className="w-7 h-7 flex items-center justify-center font-sans text-sm text-muted hover:text-soft-black disabled:opacity-20 transition-colors border border-border hover:border-soft-black disabled:hover:border-border"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSlot(i)}
                        title="Eliminar"
                        className="w-7 h-7 flex items-center justify-center font-sans text-xs text-muted hover:text-red-500 transition-colors border border-border hover:border-red-300"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFiles}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="border border-dashed border-border px-5 py-3 font-sans text-xs uppercase tracking-widest text-muted hover:border-soft-black hover:text-soft-black transition-colors"
            >
              + Subir imágenes
            </button>
            {slots.length === 0 && (
              <p className="font-sans text-xs text-muted mt-2">
                La primera foto aparece en el catálogo. Usa ↑ ↓ para cambiar el orden.
              </p>
            )}
          </div>
        </section>

        {/* Acciones */}
        {saveError && (
          <p className="font-sans text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3">
            {saveError}
          </p>
        )}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={(e) => handleSubmit(e as unknown as React.FormEvent, true)}
            disabled={saving}
            className="flex-1 border border-border py-3 font-sans text-xs uppercase tracking-widest text-muted hover:border-soft-black hover:text-soft-black disabled:opacity-40 transition-colors"
          >
            {saving ? '...' : 'Guardar como borrador'}
          </button>
          <button
            type="submit"
            disabled={saving}
            onClick={() => set('status', 'active')}
            className="flex-1 bg-soft-black text-white py-3 font-sans text-xs uppercase tracking-widest hover:bg-soft-black/80 disabled:opacity-40 transition-colors"
          >
            {saving
              ? 'Guardando...'
              : product?.status === 'active'
                ? 'Guardar cambios'
                : 'Publicar en catálogo'}
          </button>
        </div>
      </form>
    </div>
  );
}

const Input =
  'w-full border border-border px-3 py-2.5 font-sans text-sm text-soft-black bg-white focus:outline-none focus:border-soft-black';

function Label({ children }: { children: React.ReactNode }) {
  return (
    <label className="block font-sans text-xs uppercase tracking-widest text-muted mb-1.5">
      {children}
    </label>
  );
}

/* ══════════════════════════════════════════════════════════
   REGISTRAR VENTA TAB
══════════════════════════════════════════════════════════ */

function NewSaleTab({
  products,
  fixedCosts,
  onSubmit,
}: {
  products: Product[];
  fixedCosts: FixedCost[];
  onSubmit: (sale: Omit<Sale, 'id' | 'createdAt'>) => Promise<void>;
}) {
  const available = products.filter((p) => p.available !== false);
  const [productId, setProductId] = useState('');
  const [price, setPrice] = useState('');
  const [channel, setChannel] = useState<Sale['channel']>('whatsapp');
  const [paymentMethod, setPaymentMethod] = useState<Sale['paymentMethod']>('transferencia');
  const [paymentStatus, setPaymentStatus] = useState<Sale['paymentStatus']>('pagado');
  const [date, setDate] = useState(todayISO());
  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [buyerName, setBuyerName] = useState('');
  const [sellerName, setSellerName] = useState('Isabela');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const selected = products.find((p) => p.id === productId);
  useEffect(() => {
    if (selected?.price) setPrice(String(selected.price));
  }, [selected]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setLoading(true);
    setSubmitError('');
    try {
      await onSubmit({
        productId,
        productName: selected.name,
        productSku: selected.sku,
        price: Number(price),
        cost: productTotalCost(selected, fixedCosts) || undefined,
        channel,
        paymentMethod,
        paymentStatus,
        date,
        paymentDate: paymentStatus === 'pagado' ? paymentDate : undefined,
        buyerName: buyerName.trim() || undefined,
        sellerName: sellerName.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setProductId('');
      setPrice('');
      setBuyerName('');
      setNotes('');
      setSuccess(true);
      setTimeout(() => setSuccess(false), 4000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error desconocido';
      setSubmitError(`No se pudo registrar la venta: ${msg}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-lg space-y-6">
      <h2 className="font-heading text-2xl text-soft-black">Registrar venta</h2>

      {success && (
        <div className="bg-green-50 border border-green-200 px-4 py-3 font-sans text-sm text-green-700">
          ✓ Venta registrada — inventario actualizado.
        </div>
      )}

      {submitError && (
        <div className="bg-red-50 border border-red-200 px-4 py-3 font-sans text-sm text-red-700">
          {submitError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white p-6 shadow-sm space-y-5">
        <Field label="Producto">
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            required
            className={Input}
          >
            <option value="">Seleccionar producto...</option>
            {available.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Precio de venta (COP)">
          <input
            type="number"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
            min={0}
            placeholder="70000"
            className={Input}
          />
        </Field>

        <Field label="Canal">
          <ToggleGroup
            options={[
              { value: 'whatsapp', label: 'WhatsApp' },
              { value: 'presencial', label: 'Presencial' },
            ]}
            value={channel}
            onChange={(v) => setChannel(v as Sale['channel'])}
          />
        </Field>

        <Field label="Método de pago">
          <ToggleGroup
            options={[
              { value: 'transferencia', label: 'Transferencia' },
              { value: 'efectivo', label: 'Efectivo' },
            ]}
            value={paymentMethod}
            onChange={(v) => setPaymentMethod(v as Sale['paymentMethod'])}
          />
        </Field>

        <Field label="Estado de pago">
          <ToggleGroup
            options={[
              { value: 'pagado', label: 'Pagado' },
              { value: 'pendiente', label: 'Pendiente' },
            ]}
            value={paymentStatus}
            onChange={(v) => setPaymentStatus(v as Sale['paymentStatus'])}
          />
        </Field>

        <Field label="Cliente (opcional)">
          <input
            type="text"
            value={buyerName}
            onChange={(e) => setBuyerName(e.target.value)}
            placeholder="Nombre del cliente"
            className={Input}
          />
        </Field>

        <Field label="Vendido por">
          <input
            type="text"
            value={sellerName}
            onChange={(e) => setSellerName(e.target.value)}
            placeholder="Nombre de quien vendió"
            className={Input}
          />
        </Field>

        <Field label="Fecha de venta">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            className={Input}
          />
        </Field>

        {paymentStatus === 'pagado' && (
          <Field label="Fecha de pago">
            <input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              required
              className={Input}
            />
          </Field>
        )}

        <Field label="Notas (opcional)">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Ej: cliente pidió bolsa de regalo"
            className={`${Input} resize-none`}
          />
        </Field>

        <button
          type="submit"
          disabled={loading || !productId}
          className="w-full bg-soft-black text-white py-3 font-sans text-xs uppercase tracking-widest hover:bg-soft-black/80 disabled:opacity-40 transition-colors"
        >
          {loading ? 'Registrando...' : 'Registrar venta'}
        </button>
      </form>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   RESUMEN TAB
══════════════════════════════════════════════════════════ */

function SummaryTab({
  sales,
  products,
  fixedCosts,
  onMarkPaid,
}: {
  sales: Sale[];
  products: Product[];
  fixedCosts: FixedCost[];
  onMarkPaid: (sale: Sale, paymentDate: string) => Promise<void>;
}) {
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monthSales = sales.filter((s) => s.date.startsWith(thisMonth));
  const totalRevenue = monthSales.reduce((sum, s) => sum + s.price, 0);
  const pendingRevenue = monthSales
    .filter((s) => s.paymentStatus === 'pendiente')
    .reduce((sum, s) => sum + s.price, 0);
  const availableCount = products.filter(
    (p) => p.status === 'active' && p.available !== false
  ).length;
  const soldCount = products.filter((p) => p.status === 'active' && p.available === false).length;

  // Costo de una venta: el que se guardó al venderla. Si no tiene (se vendió antes de cargar
  // costos), se estima con el costo actual del producto.
  function saleCost(x: Sale): { cost: number; estimated: boolean } | null {
    if (x.cost !== undefined) return { cost: x.cost, estimated: false };
    const product = products.find((p) => p.id === x.productId);
    const current = product ? productTotalCost(product, fixedCosts) : 0;
    return current > 0 ? { cost: current, estimated: true } : null;
  }
  const monthCosts = monthSales.map(saleCost);
  const monthCogs = monthCosts.reduce((sum, c) => sum + (c?.cost ?? 0), 0);
  const salesWithoutCost = monthCosts.filter((c) => c === null).length;
  const estimatedSales = monthCosts.filter((c) => c?.estimated).length;
  const profit = totalRevenue - monthCogs;
  const margin = totalRevenue > 0 ? Math.round((profit / totalRevenue) * 100) : 0;

  const stats = [
    { label: 'Ventas este mes', value: monthSales.length },
    { label: 'Ingresos este mes', value: formatCOP(totalRevenue) },
    { label: 'Por cobrar', value: formatCOP(pendingRevenue) },
    { label: 'Disponibles', value: availableCount },
  ];

  const costStats = [
    { label: 'Costo de prendas vendidas', value: formatCOP(monthCogs) },
    { label: 'Utilidad del mes', value: formatCOP(profit) },
    { label: 'Margen', value: `${margin}%` },
  ];

  const pending = sales.filter((s) => s.paymentStatus === 'pendiente');

  return (
    <div className="space-y-8">
      <h2 className="font-heading text-2xl text-soft-black">Resumen</h2>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="bg-white p-5 shadow-sm">
            <p className="font-sans text-xs uppercase tracking-widest text-muted mb-2">{s.label}</p>
            <p className="font-heading text-3xl text-soft-black">{s.value}</p>
          </div>
        ))}
      </div>

      <div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {costStats.map((s) => (
            <div key={s.label} className="bg-white p-5 shadow-sm">
              <p className="font-sans text-xs uppercase tracking-widest text-muted mb-2">
                {s.label}
              </p>
              <p
                className={`font-heading text-2xl ${
                  s.label === 'Utilidad del mes' && profit < 0 ? 'text-red-600' : 'text-soft-black'
                }`}
              >
                {s.value}
              </p>
            </div>
          ))}
        </div>
        {estimatedSales > 0 && (
          <p className="font-sans text-xs text-muted mt-2">
            {estimatedSales} venta(s) se vendieron antes de tener costos: su costo se estima con el
            costo actual del producto.
          </p>
        )}
        {salesWithoutCost > 0 && (
          <p className="font-sans text-xs text-muted mt-2">
            {salesWithoutCost} venta(s) de este mes no tienen costo (el producto aún no tiene costos
            cargados), así que la utilidad se ve más alta de lo real.
          </p>
        )}
      </div>

      {/* Pagos pendientes */}
      {pending.length > 0 && (
        <div>
          <p className="font-sans text-xs uppercase tracking-widest text-muted mb-4">
            Pagos pendientes ({pending.length})
          </p>
          <div className="bg-white shadow-sm divide-y divide-border">
            {pending.map((sale) => (
              <PendingSaleRow key={sale.id} sale={sale} onMarkPaid={onMarkPaid} />
            ))}
          </div>
        </div>
      )}

      {/* Historial de ventas */}
      <div>
        <p className="font-sans text-xs uppercase tracking-widest text-muted mb-4">
          Historial de ventas
        </p>
        {sales.length === 0 ? (
          <p className="font-sans text-sm text-muted">Aún no hay ventas registradas.</p>
        ) : (
          <div className="bg-white shadow-sm overflow-x-auto">
            <table className="w-full min-w-[600px]">
              <thead className="bg-[#f7f5f2]">
                <tr>
                  <th className="px-4 py-3 text-left font-sans text-xs uppercase tracking-widest text-muted">
                    Fecha venta
                  </th>
                  <th className="px-4 py-3 text-left font-sans text-xs uppercase tracking-widest text-muted">
                    Producto
                  </th>
                  <th className="px-4 py-3 text-left font-sans text-xs uppercase tracking-widest text-muted hidden sm:table-cell">
                    Canal / Pago
                  </th>
                  <th className="px-4 py-3 text-center font-sans text-xs uppercase tracking-widest text-muted">
                    Estado
                  </th>
                  <th className="px-4 py-3 text-right font-sans text-xs uppercase tracking-widest text-muted">
                    Precio
                  </th>
                  <th className="px-4 py-3 text-right font-sans text-xs uppercase tracking-widest text-muted hidden sm:table-cell">
                    Utilidad
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {sales.slice(0, 50).map((sale) => (
                  <tr key={sale.id}>
                    <td className="px-4 py-3 font-sans text-sm text-muted whitespace-nowrap">
                      {formatDate(sale.date)}
                    </td>
                    <td className="px-4 py-3 font-sans text-sm text-soft-black">
                      {sale.productName}
                    </td>
                    <td className="px-4 py-3 font-sans text-xs text-muted uppercase hidden sm:table-cell">
                      {sale.channel} · {sale.paymentMethod}
                      {sale.buyerName && (
                        <span className="normal-case block text-soft-black">{sale.buyerName}</span>
                      )}
                      {sale.sellerName && (
                        <span className="normal-case block">por {sale.sellerName}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`font-sans text-xs uppercase tracking-widest px-2 py-0.5 ${
                          sale.paymentStatus === 'pagado'
                            ? 'bg-green-50 text-green-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {sale.paymentStatus === 'pagado'
                          ? `Pagado ${sale.paymentDate ? formatDate(sale.paymentDate) : ''}`
                          : 'Pendiente'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-sans text-sm text-soft-black text-right whitespace-nowrap">
                      {formatCOP(sale.price)}
                    </td>
                    <td className="px-4 py-3 font-sans text-sm text-muted text-right whitespace-nowrap hidden sm:table-cell">
                      {(() => {
                        const c = saleCost(sale);
                        return c ? (
                          <>
                            {formatCOP(sale.price - c.cost)}
                            {c.estimated && <span className="block text-xs">estimado</span>}
                          </>
                        ) : (
                          '—'
                        );
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {soldCount > 0 && (
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white p-5 shadow-sm">
            <p className="font-sans text-xs uppercase tracking-widest text-muted mb-2">
              Productos agotados
            </p>
            <p className="font-heading text-3xl text-soft-black">{soldCount}</p>
          </div>
        </div>
      )}
    </div>
  );
}

function PendingSaleRow({
  sale,
  onMarkPaid,
}: {
  sale: Sale;
  onMarkPaid: (sale: Sale, paymentDate: string) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [loading, setLoading] = useState(false);

  async function handleMark() {
    setLoading(true);
    await onMarkPaid(sale, paymentDate);
    setLoading(false);
  }

  return (
    <div className="px-4 py-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-sans text-sm text-soft-black">{sale.productName}</p>
          <p className="font-sans text-xs text-muted">
            {formatDate(sale.date)} · {sale.channel} · {sale.paymentMethod} ·{' '}
            {formatCOP(sale.price)}
            {(sale.buyerName || sale.sellerName) && (
              <span className="block">
                {sale.buyerName && `Cliente: ${sale.buyerName}`}
                {sale.buyerName && sale.sellerName && ' · '}
                {sale.sellerName && `Vendido por: ${sale.sellerName}`}
              </span>
            )}
          </p>
        </div>
        <button
          onClick={() => setExpanded((x) => !x)}
          className="font-sans text-xs uppercase tracking-widest text-muted hover:text-soft-black transition-colors ml-4"
        >
          Marcar pagado
        </button>
      </div>
      {expanded && (
        <div className="mt-3 flex items-center gap-3">
          <input
            type="date"
            value={paymentDate}
            onChange={(e) => setPaymentDate(e.target.value)}
            className="border border-border px-3 py-2 font-sans text-sm focus:outline-none focus:border-soft-black"
          />
          <button
            onClick={handleMark}
            disabled={loading}
            className="bg-soft-black text-white px-4 py-2 font-sans text-xs uppercase tracking-widest hover:bg-soft-black/80 disabled:opacity-40 transition-colors"
          >
            {loading ? '...' : 'Confirmar'}
          </button>
          <button
            onClick={() => setExpanded(false)}
            className="font-sans text-xs text-muted hover:text-soft-black transition-colors"
          >
            Cancelar
          </button>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   CATEGORÍAS TAB
══════════════════════════════════════════════════════════ */

function CategoriesTab({
  categories,
  onCategoriesChange,
}: {
  categories: Category[];
  onCategoriesChange: (cats: Category[]) => void;
}) {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState('');

  function nameToSlug(n: string) {
    return n
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const slug = nameToSlug(name);
    if (!slug) return;
    if (categories.some((c) => c.id === slug)) {
      setError('Ya existe una categoría con ese nombre.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const maxOrder = categories.reduce((m, c) => Math.max(m, c.order), 0);
      const newCat: Category = { id: slug, name: name.trim(), slug, order: maxOrder + 1 };
      await addCategory({ name: newCat.name, slug, order: newCat.order });
      onCategoriesChange([...categories, newCat].sort((a, b) => a.order - b.order));
      setName('');
    } catch {
      setError('Error al guardar. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setDeleting(id);
    try {
      await deleteCategory(id);
      onCategoriesChange(categories.filter((c) => c.id !== id));
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="max-w-lg space-y-8">
      <div>
        <h2 className="font-heading text-2xl text-soft-black mb-1">Categorías</h2>
        <p className="font-sans text-xs text-muted">
          Las categorías aparecen como filtros en el catálogo cuando hay más de una.
        </p>
      </div>

      {/* Lista actual */}
      <div className="bg-white border border-border divide-y divide-border">
        {categories.length === 0 && (
          <p className="font-sans text-sm text-muted px-4 py-6">Sin categorías.</p>
        )}
        {categories.map((cat) => (
          <div key={cat.id} className="flex items-center justify-between px-4 py-3">
            <div>
              <span className="font-sans text-sm text-soft-black">{cat.name}</span>
              <span className="font-sans text-xs text-muted ml-2">/{cat.slug}</span>
            </div>
            <button
              onClick={() => handleDelete(cat.id)}
              disabled={deleting === cat.id}
              className="font-sans text-xs text-red-500 hover:text-red-700 disabled:opacity-40 transition-colors uppercase tracking-widest"
            >
              {deleting === cat.id ? '...' : 'Eliminar'}
            </button>
          </div>
        ))}
      </div>

      {/* Agregar nueva */}
      <form onSubmit={handleAdd} className="space-y-3">
        <h3 className="font-sans text-xs uppercase tracking-widest text-muted">Nueva categoría</h3>
        {error && <p className="font-sans text-xs text-red-600 bg-red-50 px-3 py-2">{error}</p>}
        <div className="flex gap-3">
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError('');
            }}
            placeholder="Ej: Blusas"
            required
            className={`${Input} flex-1`}
          />
          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="bg-soft-black text-white px-5 font-sans text-xs uppercase tracking-widest hover:bg-soft-black/80 disabled:opacity-40 transition-colors"
          >
            {saving ? '...' : 'Agregar'}
          </button>
        </div>
        {name && (
          <p className="font-sans text-xs text-muted">
            Slug: <span className="text-soft-black">{nameToSlug(name)}</span>
          </p>
        )}
      </form>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   SHARED UI
══════════════════════════════════════════════════════════ */

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function ToggleGroup({
  options,
  value,
  onChange,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex gap-3">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`flex-1 py-2.5 font-sans text-xs uppercase tracking-widest border transition-colors ${
            value === opt.value
              ? 'bg-soft-black text-white border-soft-black'
              : 'text-muted border-border hover:border-soft-black'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   HELPERS
══════════════════════════════════════════════════════════ */

function formatCOP(amount: number) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    currencyDisplay: 'code',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(iso: string) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function todayISO() {
  return new Date().toISOString().split('T')[0];
}
