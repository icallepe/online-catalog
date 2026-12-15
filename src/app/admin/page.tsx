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
import { getCategories } from '@/features/categories/api';
import { createSaleAndMarkSold, getSales, updateSale } from '@/features/sales/api';
import type { Product } from '@/features/products/types';
import type { Category } from '@/features/categories/types';
import type { Sale } from '@/features/sales/types';

type Tab = 'products' | 'inventory' | 'new-sale' | 'summary';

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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getAllProductsForAdmin(), getCategories(), getSales()]).then(([p, c, s]) => {
      setProducts(p);
      setCategories(c);
      setSales(s);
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
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== sale.productId) return p;
        const newStock = Math.max(0, (p.stock ?? 1) - 1);
        return { ...p, stock: newStock, available: newStock > 0 };
      })
    );
    setSales((prev) => [
      { ...sale, id: Date.now().toString(), createdAt: new Date().toISOString() },
      ...prev,
    ]);
  }

  async function handleMarkPaid(sale: Sale, paymentDate: string) {
    await updateSale(sale.id, { paymentStatus: 'pagado', paymentDate });
    setSales((prev) =>
      prev.map((s) => (s.id === sale.id ? { ...s, paymentStatus: 'pagado', paymentDate } : s))
    );
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'products', label: 'Productos' },
    { key: 'inventory', label: 'Inventario' },
    { key: 'new-sale', label: 'Registrar venta' },
    { key: 'summary', label: 'Resumen' },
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
                onProductsChange={setProducts}
              />
            )}
            {tab === 'inventory' && (
              <InventoryTab products={products} onAdjustStock={handleAdjustStock} />
            )}
            {tab === 'new-sale' && (
              <NewSaleTab
                products={products.filter((p) => p.status === 'active')}
                onSubmit={handleNewSale}
              />
            )}
            {tab === 'summary' && (
              <SummaryTab sales={sales} products={products} onMarkPaid={handleMarkPaid} />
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
  onProductsChange,
}: {
  products: Product[];
  categories: Category[];
  onProductsChange: (p: Product[]) => void;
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

  async function handleSave(data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>, files: File[]) {
    let imageUrls: string[] = data.images ?? [];

    if (files.length > 0) {
      const uploaded = await uploadProductImages(files);
      imageUrls = [...imageUrls, ...uploaded];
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
        <table className="w-full min-w-[560px]">
          <thead className="bg-[#f7f5f2]">
            <tr>
              <th className="px-4 py-3 text-left font-sans text-xs uppercase tracking-widest text-muted">
                Producto
              </th>
              <th className="px-4 py-3 text-right font-sans text-xs uppercase tracking-widest text-muted">
                Precio
              </th>
              <th className="px-4 py-3 text-center font-sans text-xs uppercase tracking-widest text-muted">
                Estado
              </th>
              <th className="px-4 py-3 text-center font-sans text-xs uppercase tracking-widest text-muted">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {products.map((product) => (
              <tr key={product.id} className="hover:bg-[#f7f5f2]/40 transition-colors">
                <td className="px-4 py-3">
                  <p className="font-sans text-sm text-soft-black">{product.name}</p>
                  {product.sku && <p className="font-sans text-xs text-muted">{product.sku}</p>}
                </td>
                <td className="px-4 py-3 text-right font-sans text-sm text-soft-black">
                  {product.price ? formatCOP(product.price) : '—'}
                </td>
                <td className="px-4 py-3 text-center">
                  <button
                    onClick={() => handleToggleStatus(product)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 font-sans text-xs uppercase tracking-widest transition-colors ${
                      product.status === 'active'
                        ? 'bg-soft-black/5 text-soft-black hover:bg-soft-black/10'
                        : 'bg-[#f0f0f0] text-muted hover:bg-[#e8e8e8]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        product.status === 'active' ? 'bg-green-500' : 'bg-gray-400'
                      }`}
                    />
                    {product.status === 'active' ? 'Publicado' : 'Borrador'}
                  </button>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-center gap-3">
                    <button
                      onClick={() => openEdit(product)}
                      className="font-sans text-xs text-muted hover:text-soft-black uppercase tracking-widest transition-colors"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => handleDelete(product)}
                      disabled={deleting === product.id}
                      className="font-sans text-xs text-red-400 hover:text-red-600 uppercase tracking-widest transition-colors disabled:opacity-40"
                    >
                      {deleting === product.id ? '...' : 'Eliminar'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {products.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center font-sans text-sm text-muted">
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

/* ══════════════════════════════════════════════════════════
   PRODUCT FORM
══════════════════════════════════════════════════════════ */

interface FormState {
  name: string;
  slug: string;
  description: string;
  categoryId: string;
  price: string;
  sku: string;
  tallas: string;
  composicion: string;
  cuidado: string[];
  badge: string;
  contactWhatsapp: string;
  existingImages: string[];
  status: 'active' | 'draft';
  stock: string;
}

const DEFAULT_FORM: FormState = {
  name: '',
  slug: '',
  description: '',
  categoryId: 'pantalones',
  price: '',
  sku: '',
  tallas: 'Talla única',
  composicion: '',
  cuidado: [''],
  badge: '',
  contactWhatsapp: '+573026499648',
  existingImages: [],
  status: 'draft',
  stock: '1',
};

function toFormState(p: Product): FormState {
  return {
    name: p.name,
    slug: p.slug,
    description: p.description,
    categoryId: p.categoryId,
    price: p.price !== undefined ? String(p.price) : '',
    sku: p.sku ?? '',
    tallas: p.tallas ?? 'Talla única',
    composicion: p.composicion ?? '',
    cuidado: p.cuidado?.length ? p.cuidado : [''],
    badge: p.badge ?? '',
    contactWhatsapp: p.contactWhatsapp ?? '+573026499648',
    existingImages: p.images ?? [],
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

function ProductForm({
  product,
  categories,
  onSave,
  onCancel,
}: {
  product: Product | null;
  categories: Category[];
  onSave: (data: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>, files: File[]) => Promise<void>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<FormState>(product ? toFormState(product) : DEFAULT_FORM);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [slugEdited, setSlugEdited] = useState(!!product);
  const fileRef = useRef<HTMLInputElement>(null);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function handleNameChange(name: string) {
    set('name', name);
    if (!slugEdited) set('slug', nameToSlug(name));
  }

  function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    setNewFiles((prev) => [...prev, ...files]);
    setPreviews((prev) => [...prev, ...files.map((f) => URL.createObjectURL(f))]);
  }

  function removeExisting(url: string) {
    set(
      'existingImages',
      form.existingImages.filter((u) => u !== url)
    );
  }

  function removeNew(index: number) {
    setNewFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviews((prev) => {
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
  }

  function updateCuidado(index: number, value: string) {
    const next = [...form.cuidado];
    next[index] = value;
    set('cuidado', next);
  }

  function addCuidado() {
    set('cuidado', [...form.cuidado, '']);
  }

  function removeCuidado(index: number) {
    set(
      'cuidado',
      form.cuidado.filter((_, i) => i !== index)
    );
  }

  async function handleSubmit(e: React.FormEvent, asDraft?: boolean) {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanCuidado = form.cuidado.filter((c) => c.trim());
      const stockNum = form.stock ? Number(form.stock) : 1;
      await onSave(
        {
          name: form.name,
          slug: form.slug,
          description: form.description,
          categoryId: form.categoryId,
          price: form.price ? Number(form.price) : undefined,
          sku: form.sku || undefined,
          tallas: form.tallas || undefined,
          composicion: form.composicion || undefined,
          cuidado: cleanCuidado.length ? cleanCuidado : undefined,
          badge: form.badge || undefined,
          contactWhatsapp: form.contactWhatsapp || undefined,
          images: form.existingImages,
          thumbnail: form.existingImages[0],
          status: asDraft ? 'draft' : form.status,
          stock: stockNum,
          available: stockNum > 0,
        },
        newFiles
      );
    } finally {
      setSaving(false);
    }
  }

  const allImages = [
    ...form.existingImages.map((url) => ({ type: 'existing' as const, url })),
    ...previews.map((url, i) => ({ type: 'new' as const, url, index: i })),
  ];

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
            <div>
              <Label>Nombre *</Label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => handleNameChange(e.target.value)}
                required
                className={Input}
              />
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
                placeholder="pantalon-ejemplo"
              />
            </div>
            <div>
              <Label>Categoría</Label>
              <select
                value={form.categoryId}
                onChange={(e) => set('categoryId', e.target.value)}
                className={Input}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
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
                onChange={(e) => set('sku', e.target.value)}
                placeholder="PAN-EJ-001"
                className={Input}
              />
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>Composición</Label>
              <input
                type="text"
                value={form.composicion}
                onChange={(e) => set('composicion', e.target.value)}
                placeholder="Viscosa"
                className={Input}
              />
            </div>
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
          <div className="space-y-2">
            {form.cuidado.map((item, i) => (
              <div key={i} className="flex gap-2">
                <input
                  type="text"
                  value={item}
                  onChange={(e) => updateCuidado(i, e.target.value)}
                  placeholder="Ej: Lavar con agua fría"
                  className={`${Input} flex-1`}
                />
                <button
                  type="button"
                  onClick={() => removeCuidado(i)}
                  className="px-3 font-sans text-xs text-muted hover:text-red-500 transition-colors"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={addCuidado}
            className="font-sans text-xs uppercase tracking-widest text-muted hover:text-soft-black transition-colors"
          >
            + Agregar instrucción
          </button>
        </section>

        {/* Imágenes */}
        <section className="bg-white p-6 shadow-sm space-y-4">
          <h3 className="font-sans text-xs uppercase tracking-widest text-muted border-b border-border pb-3">
            Imágenes
          </h3>
          {allImages.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {allImages.map((img) =>
                img.type === 'existing' ? (
                  <div key={img.url} className="relative w-24 h-24 bg-[#f0f0f0]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.url} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeExisting(img.url)}
                      className="absolute top-1 right-1 w-5 h-5 bg-white/90 flex items-center justify-center font-sans text-xs text-muted hover:text-red-500"
                    >
                      ✕
                    </button>
                    {img.url === (form.existingImages[0] ?? allImages[0]?.url) && (
                      <span className="absolute bottom-0 left-0 right-0 bg-soft-black/70 font-sans text-[9px] text-white text-center py-0.5">
                        Principal
                      </span>
                    )}
                  </div>
                ) : (
                  <div key={img.index} className="relative w-24 h-24 bg-[#f0f0f0]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.url} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeNew(img.index)}
                      className="absolute top-1 right-1 w-5 h-5 bg-white/90 flex items-center justify-center font-sans text-xs text-muted hover:text-red-500"
                    >
                      ✕
                    </button>
                    <span className="absolute bottom-0 left-0 right-0 bg-soft-black/40 font-sans text-[9px] text-white text-center py-0.5">
                      Nueva
                    </span>
                  </div>
                )
              )}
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
            <p className="font-sans text-xs text-muted mt-2">
              La primera imagen es la principal del catálogo.
            </p>
          </div>
        </section>

        {/* Acciones */}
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
   INVENTARIO TAB
══════════════════════════════════════════════════════════ */

function InventoryTab({
  products,
  onAdjustStock,
}: {
  products: Product[];
  onAdjustStock: (productId: string, newStock: number) => Promise<void>;
}) {
  const active = products.filter((p) => p.status === 'active');
  const drafts = products.filter((p) => p.status === 'draft');
  const totalStock = active.reduce((sum, p) => sum + (p.stock ?? 1), 0);
  const agotados = active.filter((p) => p.available === false).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-heading text-2xl text-soft-black">Inventario</h2>
        <div className="flex gap-5">
          <span className="font-sans text-xs text-muted">
            <span className="text-soft-black font-medium">{totalStock}</span> unidades totales
          </span>
          <span className="font-sans text-xs text-muted">
            <span className="text-soft-black font-medium">{agotados}</span> agotados
          </span>
        </div>
      </div>

      <div className="bg-white shadow-sm overflow-x-auto">
        <table className="w-full min-w-[560px]">
          <thead className="bg-[#f7f5f2]">
            <tr>
              <th className="px-4 py-3 text-left font-sans text-xs uppercase tracking-widest text-muted">
                Producto
              </th>
              <th className="px-4 py-3 text-right font-sans text-xs uppercase tracking-widest text-muted">
                Precio
              </th>
              <th className="px-4 py-3 text-center font-sans text-xs uppercase tracking-widest text-muted">
                Estado
              </th>
              <th className="px-4 py-3 text-center font-sans text-xs uppercase tracking-widest text-muted">
                Unidades
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {active.map((product) => (
              <InventoryRow key={product.id} product={product} onAdjustStock={onAdjustStock} />
            ))}
            {active.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center font-sans text-sm text-muted">
                  No hay productos publicados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {drafts.length > 0 && (
        <div>
          <p className="font-sans text-xs uppercase tracking-widest text-muted mb-3">Borradores</p>
          <div className="bg-white shadow-sm divide-y divide-border">
            {drafts.map((p) => (
              <div key={p.id} className="px-4 py-3 font-sans text-sm text-muted">
                {p.name}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function InventoryRow({
  product,
  onAdjustStock,
}: {
  product: Product;
  onAdjustStock: (productId: string, newStock: number) => Promise<void>;
}) {
  const currentStock = product.stock ?? 1;
  const [editing, setEditing] = useState(false);
  const [inputVal, setInputVal] = useState(String(currentStock));
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    const n = Math.max(0, Number(inputVal));
    setSaving(true);
    await onAdjustStock(product.id, n);
    setSaving(false);
    setEditing(false);
  }

  return (
    <tr className="hover:bg-[#f7f5f2]/40 transition-colors">
      <td className="px-4 py-4">
        <p className="font-sans text-sm text-soft-black">{product.name}</p>
        {product.sku && <p className="font-sans text-xs text-muted">{product.sku}</p>}
      </td>
      <td className="px-4 py-4 text-right font-sans text-sm text-soft-black">
        {product.price ? formatCOP(product.price) : '—'}
      </td>
      <td className="px-4 py-4 text-center">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-sans text-xs uppercase tracking-widest ${
            product.available === false ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-700'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              product.available === false ? 'bg-red-500' : 'bg-green-500'
            }`}
          />
          {product.available === false ? 'Agotado' : 'Disponible'}
        </span>
      </td>
      <td className="px-4 py-4 text-center">
        {editing ? (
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
              onClick={handleSave}
              disabled={saving}
              className="font-sans text-xs text-soft-black hover:text-soft-black/60 uppercase tracking-widest disabled:opacity-40"
            >
              {saving ? '...' : 'OK'}
            </button>
            <button
              onClick={() => {
                setEditing(false);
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
              setEditing(true);
              setInputVal(String(currentStock));
            }}
            className="group flex items-center justify-center gap-2 mx-auto"
          >
            <span
              className={`font-heading text-2xl ${currentStock === 0 ? 'text-red-500' : 'text-soft-black'}`}
            >
              {currentStock}
            </span>
            <span className="font-sans text-xs text-muted uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity">
              editar
            </span>
          </button>
        )}
      </td>
    </tr>
  );
}

/* ══════════════════════════════════════════════════════════
   REGISTRAR VENTA TAB
══════════════════════════════════════════════════════════ */

function NewSaleTab({
  products,
  onSubmit,
}: {
  products: Product[];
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

  const selected = products.find((p) => p.id === productId);
  useEffect(() => {
    if (selected?.price) setPrice(String(selected.price));
  }, [selected]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setLoading(true);
    try {
      await onSubmit({
        productId,
        productName: selected.name,
        productSku: selected.sku,
        price: Number(price),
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
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-lg space-y-6">
      <h2 className="font-heading text-2xl text-soft-black">Registrar venta</h2>

      {success && (
        <div className="bg-green-50 border border-green-200 px-4 py-3 font-sans text-sm text-green-700">
          ✓ Venta registrada — producto marcado como agotado en el sitio.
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
  onMarkPaid,
}: {
  sales: Sale[];
  products: Product[];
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

  const stats = [
    { label: 'Ventas este mes', value: monthSales.length },
    { label: 'Ingresos este mes', value: formatCOP(totalRevenue) },
    { label: 'Por cobrar', value: formatCOP(pendingRevenue) },
    { label: 'Disponibles', value: availableCount },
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
