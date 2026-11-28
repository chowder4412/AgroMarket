import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetProductQueryKey,
  getGetSellerDashboardQueryKey,
  getGetSellerProductQueryKey,
  getListOrdersQueryKey,
  getListProductsQueryKey,
  getListSellerProductsQueryKey,
  getListSellerQuotationsQueryKey,
  useCreateProduct,
  useCreateProductImageUpload,
  useDeleteProduct,
  useGetSellerDashboard,
  useGetSellerProduct,
  useListSellerProducts,
  useListSellerQuotations,
  useRespondToQuotation,
  useUpdateProduct,
  useUpdateSellerOrderStatus,
} from '@workspace/api-client-react';
import type { ProductCategory, ProductInput, ProductTier, ProductUnit } from '@workspace/api-client-react';
import { ArrowDown, ArrowLeft, ArrowRight, Box, ImagePlus, PackageCheck, Plus, Truck, X } from 'lucide-react';
import { Link, useLocation, useParams } from 'wouter';
import { Button, Field, Notice, PageTitle, Skeleton } from '@/components/primitives';
import { categories, money, nextSellerOrderTransition, pretty, units } from '@/lib/format';

export function SellerDashboard() {
  const dashboard = useGetSellerDashboard({
    query: { queryKey: getGetSellerDashboardQueryKey(), retry: false },
  });
  const active = dashboard.data;
  const products = useListSellerProducts({
    query: { queryKey: getListSellerProductsQueryKey(), enabled: !!active, retry: false },
  });
  const status = useUpdateSellerOrderStatus();
  const client = useQueryClient();

  const metrics = active
    ? [
        ['Listed products', active.productCount, 'This is your live catalogue', <Box size={18} />],
        ['Active orders', active.activeOrders, 'Needs fulfilment attention', <Truck size={18} />],
        ['Revenue', money(active.revenueNgn), 'Recorded across your orders', <ArrowDown size={18} />],
        ['Units in stock', active.stockUnits, 'Across your current listings', <PackageCheck size={18} />],
      ]
    : [];

  return (
    <main className="shell page-enter py-9 md:py-12">
      <PageTitle
        eyebrow="Seller workspace"
        title="Good morning, grower."
        description="A clear view of your listings, stock and the orders to move next."
        action={
          <Link
            href="/seller/products/new"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground"
            data-testid="link-create-product"
          >
            <Plus size={16} /> Add a listing
          </Link>
        }
      />
      {dashboard.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-32" />)}
        </div>
      ) : dashboard.isError ? (
        <Notice>
          Seller overview is available after signing in as a seller.{' '}
          <Link href="/sign-in" className="ml-2 font-bold underline" data-testid="link-seller-sign-in">
            Sign in
          </Link>
        </Notice>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {metrics.map(([title, value, desc, icon]) => (
              <div
                key={String(title)}
                className="rounded-[20px] border border-border bg-card p-5"
                data-testid={`metric-seller-${String(title).toLowerCase().replaceAll(' ', '-')}`}
              >
                <span className="grid size-9 place-items-center rounded-xl bg-secondary text-primary">
                  {icon}
                </span>
                <p className="mt-4 text-xs font-semibold text-muted-foreground">{title}</p>
                <p className="serif mt-1 text-3xl">{value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{desc}</p>
              </div>
            ))}
          </div>
          <section className="mt-10">
            <div className="mb-4 flex items-end justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Fulfilment</p>
                <h2 className="serif mt-1 text-3xl">Recent orders</h2>
              </div>
              <span className="text-xs text-muted-foreground">{active?.recentOrders.length ?? 0} recent</span>
            </div>
            {!active?.recentOrders.length ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
                New orders will appear here.
              </div>
            ) : (
              <div className="overflow-hidden rounded-[20px] border border-border bg-card">
                <div className="hidden grid-cols-[1.2fr_1.3fr_.8fr_.8fr_1.3fr] gap-3 bg-secondary/60 px-5 py-3 text-[10px] font-bold uppercase tracking-[.14em] text-muted-foreground sm:grid">
                  <span>Order</span>
                  <span>Buyer delivery</span>
                  <span>Total</span>
                  <span>Status</span>
                  <span>Update</span>
                </div>
                {active.recentOrders.map((order) => {
                  const next = nextSellerOrderTransition[order.status];
                  return (
                    <div
                      key={order.id}
                      className="grid gap-3 border-t border-border px-4 py-4 sm:grid-cols-[1.2fr_1.3fr_.8fr_.8fr_1.3fr] sm:items-center sm:px-5"
                      data-testid={`row-seller-order-${order.id}`}
                    >
                      <div>
                        <p className="text-xs text-muted-foreground">Order</p>
                        <strong>{order.orderNumber}</strong>
                      </div>
                      <div className="text-sm">{order.deliveryAddress}</div>
                      <strong>{money(order.total)}</strong>
                      <span
                        className="w-fit rounded-full bg-secondary px-3 py-1 text-xs font-bold"
                        data-testid={`status-seller-order-${order.id}`}
                      >
                        {pretty(order.status)}
                      </span>
                      <select
                        value={order.status}
                        disabled={!next || status.isPending}
                        onChange={(e) => {
                          const nextValue = e.target.value;
                          if (next && nextValue === next.value) {
                            status.mutate(
                              { id: order.id, data: { status: next.value } },
                              {
                                onSuccess: () => {
                                  client.invalidateQueries({ queryKey: getGetSellerDashboardQueryKey() });
                                  client.invalidateQueries({ queryKey: getListOrdersQueryKey() });
                                },
                              },
                            );
                          }
                        }}
                        className="rounded-lg border border-input bg-background px-3 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-60"
                        aria-label={`Update order ${order.orderNumber}`}
                        data-testid={`select-order-status-${order.id}`}
                      >
                        <option value={order.status}>{pretty(order.status)}</option>
                        {next && <option value={next.value}>{next.label}</option>}
                      </select>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
          <section className="mt-10">
            <div className="mb-4 flex items-end justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Your catalogue</p>
                <h2 className="serif mt-1 text-3xl">Inventory</h2>
              </div>
              <Link href="/seller/products/new" className="text-sm font-bold text-primary" data-testid="link-add-inventory">
                Add product +
              </Link>
            </div>
            {products.isLoading ? (
              <Skeleton className="h-24" />
            ) : products.isError ? (
              <Notice>
                Inventory could not be loaded.{' '}
                <button onClick={() => products.refetch()} className="underline" data-testid="button-retry-inventory">
                  Retry
                </button>
              </Notice>
            ) : products.data?.length ? (
              <div className="overflow-hidden rounded-[20px] border border-border bg-card">
                {products.data.map((product) => (
                  <Link
                    key={product.id}
                    href={`/seller/products/${product.id}`}
                    className="flex items-center gap-4 border-b border-border p-4 last:border-0 hover:bg-secondary/40"
                    data-testid={`row-inventory-${product.id}`}
                  >
                    <div className="size-14 overflow-hidden rounded-xl bg-secondary">
                      {product.imageUrl && <img src={product.imageUrl} alt="" className="h-full w-full object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold">{product.name}</p>
                        {product.status && product.status !== 'active' && (
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                              product.status === 'pending'
                                ? 'bg-[#fff0d6] text-[#785728]'
                                : 'bg-secondary text-muted-foreground'
                            }`}
                          >
                            {pretty(product.status)}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {money(product.price)} / {product.unit} · {product.location}
                      </p>
                    </div>
                    <span className="text-sm font-semibold">
                      {product.stock} {product.unit}
                    </span>
                    <ArrowRight size={16} className="text-muted-foreground" />
                  </Link>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
                <p className="font-semibold">Your catalogue is waiting for its first listing.</p>
                <Link
                  href="/seller/products/new"
                  className="mt-3 inline-flex text-sm font-bold text-primary"
                  data-testid="link-first-listing"
                >
                  Create your first listing <ArrowRight size={14} className="ml-1" />
                </Link>
              </div>
            )}
          </section>
        </>
      )}
      {status.isError && (
        <div className="mt-4">
          <Notice>That fulfilment update did not save. Please try again.</Notice>
        </div>
      )}
    </main>
  );
}

export function ProductEditor({ editing }: { editing: boolean }) {
  const params = useParams<{ id?: string }>();
  const id = Number(params.id);
  const productQuery = useGetSellerProduct(editing ? id : 0, {
    query: {
      queryKey: getGetSellerProductQueryKey(editing ? id : 0),
      enabled: editing && Number.isFinite(id),
      retry: false,
    },
  });
  const create = useCreateProduct();
  const update = useUpdateProduct();
  const remove = useDeleteProduct();
  const createImageUpload = useCreateProductImageUpload();
  const client = useQueryClient();
  const [, setLocation] = useLocation();
  const [notice, setNotice] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [form, setForm] = useState<ProductInput>({
    name: '',
    description: '',
    category: 'produce',
    unit: 'kg',
    price: 0,
    minOrder: 1,
    stock: 0,
    imageUrl: '',
    location: '',
    farmName: '',
    wholesaleTiers: [],
  });
  const loadedId = useRef<number | null>(null);

  useEffect(() => {
    if (editing && productQuery.data && loadedId.current !== id) {
      const value = productQuery.data;
      loadedId.current = id;
      setForm({
        name: value.name,
        description: value.description,
        category: value.category,
        unit: value.unit,
        price: value.price,
        minOrder: value.minOrder,
        stock: value.stock,
        imageUrl: value.imageUrl,
        location: value.location,
        farmName: value.farmName,
        wholesaleTiers: value.wholesaleTiers || [],
      });
    }
  }, [editing, id, productQuery.data]);

  const setField = <K extends keyof ProductInput>(key: K, value: ProductInput[K]) =>
    setForm((current) => ({ ...current, [key]: value }));
  const tiers = form.wholesaleTiers || [];
  const updateTier = (index: number, change: Partial<ProductTier>) =>
    setField(
      'wholesaleTiers',
      tiers.map((tier, tierIndex) => (tierIndex === index ? { ...tier, ...change } : tier)),
    );

  const save = (e: FormEvent) => {
    e.preventDefault();
    const onSaved = () => {
      client.invalidateQueries({ queryKey: getListProductsQueryKey() });
      client.invalidateQueries({ queryKey: getListSellerProductsQueryKey() });
      client.invalidateQueries({ queryKey: getGetSellerDashboardQueryKey() });
      if (editing) {
        client.invalidateQueries({ queryKey: getGetProductQueryKey(id) });
        client.invalidateQueries({ queryKey: getGetSellerProductQueryKey(id) });
      }
      setNotice('Listing saved.');
      window.setTimeout(() => setLocation('/seller'), 550);
    };
    if (editing) update.mutate({ id, data: { ...form } }, { onSuccess: onSaved });
    else create.mutate({ data: { ...form } }, { onSuccess: onSaved });
  };

  const toggleStatus = () => {
    const currentStatus = productQuery.data?.status;
    if (!editing || !currentStatus || currentStatus === 'pending') return;
    const nextStatus = currentStatus === 'active' ? 'inactive' : 'active';
    update.mutate(
      { id, data: { status: nextStatus } },
      {
        onSuccess: () => {
          client.invalidateQueries({ queryKey: getListProductsQueryKey() });
          client.invalidateQueries({ queryKey: getListSellerProductsQueryKey() });
          client.invalidateQueries({ queryKey: getGetSellerDashboardQueryKey() });
          client.invalidateQueries({ queryKey: getGetProductQueryKey(id) });
          client.invalidateQueries({ queryKey: getGetSellerProductQueryKey(id) });
          setNotice(nextStatus === 'inactive' ? 'Listing paused.' : 'Listing reactivated.');
        },
      },
    );
  };

  const handleDelete = () => {
    remove.mutate(
      { id },
      {
        onSuccess: () => {
          client.invalidateQueries({ queryKey: getListProductsQueryKey() });
          client.invalidateQueries({ queryKey: getListSellerProductsQueryKey() });
          client.invalidateQueries({ queryKey: getGetSellerDashboardQueryKey() });
          setLocation('/seller');
        },
      },
    );
  };

  const handleImageFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as const;
    type AllowedMime = (typeof allowed)[number];
    if (!allowed.includes(file.type as AllowedMime)) {
      setUploadError('Please upload a JPEG, PNG, WebP, or AVIF image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Images must be 5 MB or smaller.');
      return;
    }
    setUploadError('');
    setUploadingImage(true);
    try {
      const session = await createImageUpload.mutateAsync({
        data: { contentType: file.type as AllowedMime, fileSizeBytes: file.size },
      });
      const uploadResponse = await fetch(session.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type },
        body: file,
      });
      if (!uploadResponse.ok) {
        throw new Error('Could not upload image to storage.');
      }
      setField('imageUrl', session.publicUrl);
    } catch (error) {
      setUploadError(
        error instanceof Error ? error.message : 'Image upload failed. You can also paste an image URL below.',
      );
    } finally {
      setUploadingImage(false);
    }
  };

  if (editing && productQuery.isLoading) {
    return (
      <main className="shell py-12">
        <Skeleton className="h-[600px]" />
      </main>
    );
  }
  if (editing && productQuery.isError) {
    return (
      <main className="shell py-12">
        <Notice>
          We couldn&apos;t load this product for editing.{' '}
          <Link href="/seller" className="underline" data-testid="link-back-seller">
            Back to seller workspace
          </Link>
        </Notice>
      </main>
    );
  }

  return (
    <main className="shell page-enter py-9 md:py-12">
      <Link href="/seller" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-primary" data-testid="link-back-seller-list">
        <ArrowLeft size={16} />
        Seller workspace
      </Link>
      <PageTitle
        eyebrow="Seller catalogue"
        title={editing ? 'Edit your listing' : 'List something good'}
        description="Give buyers the details they need: the measure, the price and where it comes from."
      />
      <form onSubmit={save} className="grid gap-5 rounded-[24px] border border-border bg-card p-5 md:grid-cols-2 md:p-8">
        <Field label="Product name" value={form.name} onChange={(v) => setField('name', v)} required testId="input-product-name" placeholder="e.g. Fresh Roma tomatoes" />
        <label className="block">
          <span className="mb-2 block text-sm font-bold">Category</span>
          <select
            value={form.category}
            onChange={(e) => setField('category', e.target.value as ProductCategory)}
            className="h-12 w-full rounded-xl border border-input bg-background px-3"
            data-testid="select-product-category"
          >
            {categories.filter((c) => c.value !== 'all').map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </label>
        <Field label="Price (₦)" value={String(form.price || '')} onChange={(v) => setField('price', Number(v))} type="number" min="1" required testId="input-product-price" />
        <label className="block">
          <span className="mb-2 block text-sm font-bold">Sold by</span>
          <select
            value={form.unit}
            onChange={(e) => setField('unit', e.target.value as ProductUnit)}
            className="h-12 w-full rounded-xl border border-input bg-background px-3"
            data-testid="select-product-unit"
          >
            {units.map((unit) => (
              <option key={unit} value={unit}>{unit}</option>
            ))}
          </select>
        </label>
        <Field label="Minimum order" value={String(form.minOrder)} onChange={(v) => setField('minOrder', Number(v))} type="number" min="1" required testId="input-product-min-order" />
        <Field label="Available stock" value={String(form.stock)} onChange={(v) => setField('stock', Number(v))} type="number" min="0" required testId="input-product-stock" />
        <Field label="Farm / business name" value={form.farmName} onChange={(v) => setField('farmName', v)} required testId="input-product-farm" />
        <Field label="Location" value={form.location} onChange={(v) => setField('location', v)} required testId="input-product-location" placeholder="Town, State" />
        <div className="space-y-3 rounded-2xl border border-border bg-[#f5f0e6]/70 p-4 md:col-span-2 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="block text-sm font-bold">Product photo</span>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Upload a photo (JPEG, PNG, WebP, or AVIF up to 5 MB) or paste an image URL.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5 text-xs font-semibold text-foreground hover:bg-secondary">
              <ImagePlus size={15} />
              {uploadingImage ? 'Uploading…' : 'Upload photo'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={handleImageFileChange}
                disabled={uploadingImage}
                className="sr-only"
                data-testid="input-product-image-file"
              />
            </label>
          </div>
          {form.imageUrl && (
            <div className="flex items-center gap-3 rounded-xl border border-border bg-card p-2.5">
              <img
                src={form.imageUrl}
                alt={form.name || 'Product preview'}
                className="size-16 rounded-lg object-cover bg-secondary"
              />
              <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{form.imageUrl}</span>
              <button
                type="button"
                onClick={() => setField('imageUrl', '')}
                className="rounded-full p-1.5 text-muted-foreground hover:bg-secondary hover:text-red-700"
                aria-label="Clear image"
              >
                <X size={15} />
              </button>
            </div>
          )}
          {uploadError && <Notice>{uploadError}</Notice>}
          <Field label="Image URL" value={form.imageUrl} onChange={(v) => setField('imageUrl', v)} testId="input-product-image" placeholder="https://..." />
        </div>
        <section className="rounded-2xl border border-border bg-[#f5f0e6]/70 p-4 md:col-span-2 md:p-5" aria-labelledby="wholesale-heading">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="wholesale-heading" className="font-bold">Wholesale price breaks</h2>
              <p className="mt-1 max-w-xl text-xs leading-5 text-muted-foreground">
                Optional. Set a minimum quantity and unit price for larger orders. Buyers will see each tier on your listing.
              </p>
            </div>
            <Button
              type="button"
              onClick={() =>
                setField('wholesaleTiers', [...tiers, { minQuantity: Math.max(form.minOrder, 1), unitPrice: form.price || 1 }])
              }
              className="border border-border bg-card px-4 py-2.5 text-xs text-foreground hover:bg-secondary"
              data-testid="button-add-wholesale-tier"
            >
              <Plus size={15} />
              Add price tier
            </Button>
          </div>
          {tiers.length > 0 ? (
            <div className="mt-4 space-y-2">
              {tiers.map((tier, index) => (
                <div
                  key={index}
                  className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 rounded-xl bg-card p-3"
                  data-testid={`row-wholesale-tier-${index}`}
                >
                  <Field
                    label={`Minimum quantity (${form.unit})`}
                    value={String(tier.minQuantity)}
                    onChange={(v) => updateTier(index, { minQuantity: Number(v) })}
                    type="number"
                    min="1"
                    required
                    testId={`input-wholesale-quantity-${index}`}
                  />
                  <Field
                    label={`Unit price (₦/${form.unit})`}
                    value={String(tier.unitPrice)}
                    onChange={(v) => updateTier(index, { unitPrice: Number(v) })}
                    type="number"
                    min="1"
                    required
                    testId={`input-wholesale-price-${index}`}
                  />
                  <button
                    type="button"
                    onClick={() => setField('wholesaleTiers', tiers.filter((_, tierIndex) => tierIndex !== index))}
                    className="mb-1 grid size-10 place-items-center rounded-full text-muted-foreground hover:bg-red-50 hover:text-red-700"
                    aria-label={`Remove wholesale tier ${index + 1}`}
                    data-testid={`button-remove-wholesale-tier-${index}`}
                  >
                    <X size={16} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 rounded-xl border border-dashed border-border px-4 py-3 text-xs text-muted-foreground">
              No bulk pricing set. Your base price will apply to all orders.
            </p>
          )}
        </section>
        <label className="block md:col-span-2">
          <span className="mb-2 block text-sm font-bold">Description</span>
          <textarea
            rows={5}
            value={form.description}
            onChange={(e) => setField('description', e.target.value)}
            className="w-full rounded-xl border border-input bg-background px-4 py-3 outline-none focus:ring-2 focus:ring-primary/30"
            placeholder="Tell buyers about quality, harvest or handling."
            data-testid="input-product-description"
          />
        </label>
        {notice && (
          <div className="md:col-span-2">
            <Notice tone="success">{notice}</Notice>
          </div>
        )}
        {(create.isError || update.isError) && (
          <div className="md:col-span-2">
            <Notice>We couldn&apos;t save this listing. Check the details and try again.</Notice>
          </div>
        )}
        {remove.isError && (
          <div className="md:col-span-2">
            <Notice>
              {remove.error instanceof Error
                ? remove.error.message
                : 'This listing could not be deleted. Pause it instead if it has order history.'}
            </Notice>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <Button
            type="submit"
            disabled={create.isPending || update.isPending || remove.isPending}
            className="bg-primary text-primary-foreground hover:bg-[#214b37]"
            data-testid="button-save-product"
          >
            {create.isPending || update.isPending ? 'Saving listing…' : editing ? 'Save changes' : 'Publish listing'}{' '}
            <ArrowRight size={16} />
          </Button>
          {editing && productQuery.data?.status && productQuery.data.status !== 'pending' && (
            <Button
              type="button"
              onClick={toggleStatus}
              disabled={update.isPending || remove.isPending}
              className="border border-border bg-secondary text-secondary-foreground hover:bg-secondary/80"
              data-testid="button-toggle-product-status"
            >
              {productQuery.data.status === 'active' ? 'Pause listing' : 'Reactivate listing'}
            </Button>
          )}
          <Link href="/seller" className="inline-flex items-center rounded-full border border-border px-5 py-3 text-sm font-semibold" data-testid="link-cancel-product">
            Cancel
          </Link>
          {editing && (
            <div className="ml-auto flex items-center gap-2">
              {confirmDelete ? (
                <>
                  <span className="text-xs font-semibold text-red-700">Delete permanently?</span>
                  <Button
                    type="button"
                    onClick={handleDelete}
                    disabled={remove.isPending}
                    className="bg-red-700 px-4 py-2 text-xs text-white hover:bg-red-800"
                    data-testid="button-confirm-delete-product"
                  >
                    {remove.isPending ? 'Deleting…' : 'Confirm delete'}
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    disabled={remove.isPending}
                    className="border border-border px-3 py-2 text-xs"
                  >
                    Keep
                  </Button>
                </>
              ) : (
                <Button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  disabled={update.isPending || remove.isPending}
                  className="border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800 hover:bg-red-100"
                  data-testid="button-delete-product"
                >
                  Delete listing
                </Button>
              )}
            </div>
          )}
        </div>
      </form>
    </main>
  );
}

export function SellerQuotationsPage() {
  const quotes = useListSellerQuotations({
    query: { queryKey: getListSellerQuotationsQueryKey(), retry: false },
  });
  const respond = useRespondToQuotation();
  const client = useQueryClient();
  const [unitPrices, setUnitPrices] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<Record<number, string>>({});

  const saveResponse = (
    id: number,
    status: 'quoted' | 'declined',
    items: { quotationItemId: number; unitPriceNgn: number }[] = [],
  ) => {
    respond.mutate(
      { id, data: { status, message: messages[id] || '', ...(status === 'quoted' ? { items } : {}) } },
      { onSuccess: () => client.invalidateQueries({ queryKey: getListSellerQuotationsQueryKey() }) },
    );
  };

  return (
    <main className="shell page-enter py-9 md:py-12">
      <PageTitle
        eyebrow="Seller workspace"
        title="Bulk quote requests"
        description="Review requests that include your products and send a firm total or decline them."
      />
      {quotes.isLoading ? (
        <Skeleton className="h-40" />
      ) : quotes.isError ? (
        <Notice>
          Sign in with a seller account to view quote requests.{' '}
          <Link href="/sign-in" className="font-bold underline">Sign in</Link>
        </Notice>
      ) : !quotes.data?.length ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
          <h2 className="serif text-2xl">No requests for your listings yet.</h2>
          <p className="mt-2 text-sm text-muted-foreground">New business requests will appear here.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {quotes.data.map((quote) => {
            const response = quote.responses[0];
            const closed = quote.status === 'accepted' || quote.status === 'declined';
            return (
              <article
                key={quote.id}
                className="grid gap-5 rounded-2xl border border-border bg-card p-5 lg:grid-cols-[1fr_320px]"
                data-testid={`card-seller-quotation-${quote.id}`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        {new Date(quote.createdAt).toLocaleDateString('en-NG', { dateStyle: 'medium' })}
                      </p>
                      <h2 className="serif mt-1 text-2xl">{quote.businessName}</h2>
                    </div>
                    <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold">
                      {pretty(response?.status || quote.status)}
                    </span>
                  </div>
                  {quote.notes && <p className="mt-3 text-sm text-muted-foreground">{quote.notes}</p>}
                  <div className="mt-4 divide-y divide-border rounded-xl border border-border">
                    {quote.items.map((item) => (
                      <div key={item.quotationItemId} className="flex flex-wrap justify-between gap-2 px-3 py-2 text-sm">
                        <span>{item.name} · {item.quantity} {item.unit}</span>
                        <span className="text-muted-foreground">Listed {money(item.unitPrice)}/{item.unit}</span>
                      </div>
                    ))}
                  </div>
                  {response?.status === 'quoted' && (
                    <p className="mt-3 text-sm">
                      Your quote: <strong>{response.totalNgn === null ? 'Awaiting price' : money(response.totalNgn)}</strong>
                      {response.message && <span className="text-muted-foreground"> · {response.message}</span>}
                    </p>
                  )}
                </div>
                {!closed && response?.status !== 'accepted' && (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      const items = quote.items.map((item) => ({
                        quotationItemId: item.quotationItemId,
                        unitPriceNgn: Number(
                          unitPrices[`${quote.id}:${item.quotationItemId}`] ??
                            response?.items.find((line) => line.quotationItemId === item.quotationItemId)?.unitPriceNgn,
                        ),
                      }));
                      if (items.every((item) => Number.isSafeInteger(item.unitPriceNgn) && item.unitPriceNgn > 0)) {
                        saveResponse(quote.id, 'quoted', items);
                      }
                    }}
                    className="space-y-3 rounded-xl bg-secondary/40 p-4"
                  >
                    <div className="space-y-2">
                      {quote.items.map((item) => {
                        const existingPrice = response?.items.find(
                          (line) => line.quotationItemId === item.quotationItemId,
                        )?.unitPriceNgn;
                        const key = `${quote.id}:${item.quotationItemId}`;
                        return (
                          <Field
                            key={item.quotationItemId}
                            label={`${item.name} · ₦/${item.unit}`}
                            value={unitPrices[key] ?? (existingPrice ? String(existingPrice) : '')}
                            onChange={(value) => setUnitPrices((current) => ({ ...current, [key]: value }))}
                            type="number"
                            min="1"
                            required
                            testId={`input-quotation-line-price-${item.quotationItemId}`}
                          />
                        );
                      })}
                    </div>
                    <label className="block">
                      <span className="mb-2 block text-sm font-bold">Message to buyer</span>
                      <textarea
                        rows={3}
                        value={messages[quote.id] ?? response?.message ?? ''}
                        onChange={(event) => setMessages((current) => ({ ...current, [quote.id]: event.target.value }))}
                        maxLength={1000}
                        className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                        data-testid={`input-quotation-message-${quote.id}`}
                      />
                    </label>
                    <p className="text-sm font-bold">
                      Calculated total:{' '}
                      {money(
                        quote.items.reduce(
                          (sum, item) =>
                            sum +
                            item.quantity *
                              Number(
                                unitPrices[`${quote.id}:${item.quotationItemId}`] ??
                                  response?.items.find((line) => line.quotationItemId === item.quotationItemId)?.unitPriceNgn ??
                                  0,
                              ),
                          0,
                        ),
                      )}
                    </p>
                    {respond.isError && <Notice>We couldn&apos;t save that quote. Please try again.</Notice>}
                    <div className="flex gap-2">
                      <Button
                        type="submit"
                        disabled={
                          respond.isPending ||
                          quote.items.some(
                            (item) =>
                              !Number(
                                unitPrices[`${quote.id}:${item.quotationItemId}`] ??
                                  response?.items.find((line) => line.quotationItemId === item.quotationItemId)?.unitPriceNgn,
                              ),
                          )
                        }
                        className="bg-primary px-4 py-2.5 text-xs text-primary-foreground"
                        data-testid={`button-submit-quotation-${quote.id}`}
                      >
                        Send quote
                      </Button>
                      <Button
                        type="button"
                        onClick={() => saveResponse(quote.id, 'declined')}
                        disabled={respond.isPending}
                        className="border border-border bg-card px-4 py-2.5 text-xs"
                        data-testid={`button-decline-quotation-${quote.id}`}
                      >
                        Decline
                      </Button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
