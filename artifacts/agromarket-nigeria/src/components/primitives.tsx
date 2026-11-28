import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useUser } from '@clerk/react';
import { useQueryClient } from '@tanstack/react-query';
import { getGetCartQueryKey, useAddCartItem } from '@workspace/api-client-react';
import type { Product } from '@workspace/api-client-react';
import { BadgeCheck, Check, Leaf, MapPin, Plus } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { money, pretty } from '@/lib/format';

export function Button({ children, className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

export function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
      <div>
        {eyebrow && (
          <p className="mb-2 text-xs font-bold uppercase tracking-[.18em] text-primary">
            {eyebrow}
          </p>
        )}
        <h1 className="serif text-4xl leading-tight tracking-tight md:text-5xl">{title}</h1>
        {description && <p className="mt-3 max-w-2xl text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Notice({
  children,
  tone = 'error',
}: {
  children: ReactNode;
  tone?: 'error' | 'success' | 'info';
}) {
  const toneClass =
    tone === 'error'
      ? 'border-red-200 bg-red-50 text-red-800'
      : tone === 'success'
        ? 'border-green-200 bg-green-50 text-green-900'
        : 'border-[#d9d2c3] bg-[#f5f0e6] text-[#42594a]';
  return (
    <div role="status" data-testid={`notice-${tone}`} className={`rounded-xl border px-4 py-3 text-sm ${toneClass}`}>
      {children}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-secondary/70 ${className}`} />;
}

export function Field({
  label,
  value,
  onChange,
  testId,
  type = 'text',
  ...props
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  testId: string;
  type?: string;
  required?: boolean;
  min?: string;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={props.required}
        min={props.min}
        placeholder={props.placeholder}
        className="h-12 w-full rounded-xl border border-input bg-background px-4 outline-none focus:ring-2 focus:ring-primary/30"
        data-testid={testId}
      />
    </label>
  );
}

export function ProductCard({ product }: { product: Product }) {
  const { isSignedIn } = useUser();
  const [, setLocation] = useLocation();
  const add = useAddCartItem();
  const client = useQueryClient();
  const [added, setAdded] = useState(false);

  const addItem = () => {
    if (!isSignedIn) {
      setLocation('/sign-in');
      return;
    }
    add.mutate(
      { data: { productId: product.id, quantity: product.minOrder || 1 } },
      {
        onSuccess: () => {
          client.invalidateQueries({ queryKey: getGetCartQueryKey() });
          setAdded(true);
          window.setTimeout(() => setAdded(false), 1800);
        },
      },
    );
  };

  return (
    <article
      className="group overflow-hidden rounded-[22px] border border-border bg-card transition-transform duration-200 hover:-translate-y-1"
      data-testid={`card-product-${product.id}`}
    >
      <Link
        href={`/products/${product.id}`}
        className="relative block aspect-[1.18] overflow-hidden bg-secondary"
        data-testid={`link-product-${product.id}`}
      >
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            data-testid={`img-product-${product.id}`}
          />
        ) : (
          <div className="grid h-full place-items-center text-primary/50">
            <Leaf size={44} />
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-background/90 px-3 py-1 text-[10px] font-bold uppercase tracking-[.13em]">
          {pretty(product.category)}
        </span>
        {product.verified && (
          <span
            className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-primary text-primary-foreground"
            title="Verified farm"
          >
            <BadgeCheck size={17} />
          </span>
        )}
      </Link>
      <div className="p-4">
        <div className="mb-2 flex items-center gap-1 text-xs text-muted-foreground">
          <MapPin size={12} />
          {product.location || 'Nigeria'} <span className="px-1">·</span>
          {product.farmName || product.sellerName}
        </div>
        <Link
          href={`/products/${product.id}`}
          className="serif block min-h-14 text-xl leading-6 hover:text-primary"
          data-testid={`text-product-name-${product.id}`}
        >
          {product.name}
        </Link>
        <div className="mt-3 flex items-end justify-between gap-2">
          <div>
            <span className="text-lg font-bold">{money(product.price)}</span>
            <span className="ml-1 text-xs text-muted-foreground">/ {product.unit}</span>
            <div className="mt-0.5 text-[11px] text-muted-foreground">
              Min. {product.minOrder} {product.unit}
            </div>
          </div>
          <Button
            onClick={addItem}
            disabled={add.isPending || product.stock <= 0}
            className={`h-10 px-4 ${
              added ? 'bg-[#dbe9d8] text-primary' : 'bg-primary text-primary-foreground hover:bg-[#214b37]'
            }`}
            data-testid={`button-add-product-${product.id}`}
          >
            {added ? <Check size={16} /> : <Plus size={16} />}
            {added ? 'Added' : add.isPending ? 'Adding' : 'Add'}
          </Button>
        </div>
        {add.isError && (
          <p className="mt-2 text-xs text-red-700" role="alert">
            Could not add to basket. Please try again.
          </p>
        )}
      </div>
    </article>
  );
}

export function ProductGrid({
  products,
  loading,
  error,
  onRetry,
}: {
  products?: Product[];
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
}) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="aspect-[.77] rounded-[22px]" />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <Notice>
        We couldn&apos;t load the market just now.{' '}
        <button onClick={onRetry} className="ml-1 underline" data-testid="button-retry-products">
          Try again
        </button>
      </Notice>
    );
  }
  if (!products?.length) {
    return (
      <div className="rounded-3xl border border-dashed border-border bg-card/50 px-5 py-14 text-center">
        <Leaf size={30} className="mx-auto text-primary" />
        <h3 className="serif mt-3 text-2xl">Nothing on this shelf yet</h3>
        <p className="mt-1 text-sm text-muted-foreground">Try another search or category.</p>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
