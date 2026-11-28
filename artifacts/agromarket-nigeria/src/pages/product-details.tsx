import { useEffect, useState } from 'react';
import { useUser } from '@clerk/react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetCartQueryKey,
  getGetProductQueryKey,
  useAddCartItem,
  useGetProduct,
} from '@workspace/api-client-react';
import { ArrowLeft, BadgeCheck, Leaf, Minus, Plus, ShoppingBag } from 'lucide-react';
import { Link, useLocation, useParams } from 'wouter';
import { Button, Notice, Skeleton } from '@/components/primitives';
import { money, pretty } from '@/lib/format';

export function ProductDetails() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { isSignedIn } = useUser();
  const [, setLocation] = useLocation();
  const product = useGetProduct(id, {
    query: { queryKey: getGetProductQueryKey(id), enabled: Number.isFinite(id) },
  });
  const add = useAddCartItem();
  const client = useQueryClient();
  const [qty, setQty] = useState(1);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (product.data) {
      setQty(Math.max(1, product.data.minOrder || 1));
      setSuccess(false);
    }
  }, [product.data?.id, product.data?.minOrder]);

  if (product.isLoading) {
    return (
      <main className="shell page-enter py-10">
        <Skeleton className="h-[420px]" />
      </main>
    );
  }
  if (product.isError || !product.data) {
    return (
      <main className="shell py-14">
        <Notice>
          We couldn&apos;t find this listing.{' '}
          <Link href="/" className="underline" data-testid="link-return-market">
            Return to the market
          </Link>
        </Notice>
      </main>
    );
  }

  const item = product.data;
  const minQty = Math.max(1, item.minOrder || 1);
  const maxQty = Math.max(minQty, item.stock);

  const handleAdd = () => {
    if (!isSignedIn) {
      setLocation('/sign-in');
      return;
    }
    add.mutate(
      { data: { productId: item.id, quantity: qty } },
      {
        onSuccess: () => {
          client.invalidateQueries({ queryKey: getGetCartQueryKey() });
          setSuccess(true);
        },
      },
    );
  };

  return (
    <main className="shell page-enter py-8 md:py-12">
      <Link
        href="/"
        className="mb-7 inline-flex items-center gap-2 text-sm font-semibold text-primary"
        data-testid="link-back-products"
      >
        <ArrowLeft size={16} />
        Back to market
      </Link>
      <div className="grid gap-8 md:grid-cols-[1.08fr_.92fr]">
        <div className="relative min-h-[330px] overflow-hidden rounded-[28px] bg-secondary md:min-h-[520px]">
          {item.imageUrl ? (
            <img
              src={item.imageUrl}
              alt={item.name}
              className="absolute inset-0 h-full w-full object-cover"
              data-testid={`img-product-detail-${item.id}`}
            />
          ) : (
            <div className="grid h-full min-h-[330px] place-items-center text-primary/40">
              <Leaf size={70} />
            </div>
          )}
          {item.verified && (
            <span className="absolute left-4 top-4 flex items-center gap-1.5 rounded-full bg-background px-3 py-2 text-xs font-bold text-primary">
              <BadgeCheck size={16} />
              Verified farm
            </span>
          )}
        </div>
        <div className="flex flex-col justify-center">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-primary">
            {pretty(item.category)} · {item.location}
          </p>
          <h1 className="serif mt-3 text-4xl leading-tight md:text-5xl" data-testid="text-product-detail-name">
            {item.name}
          </h1>
          <p className="mt-4 leading-7 text-muted-foreground">{item.description}</p>
          <div className="mt-6 flex items-center gap-3 border-y border-border py-5">
            <span className="text-3xl font-bold">{money(item.price)}</span>
            <span className="text-muted-foreground">per {item.unit}</span>
            <span className="ml-auto flex items-center gap-1 text-sm text-muted-foreground">
              ★ {item.rating?.toFixed(1) || 'New'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 py-5 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Grown / supplied by</p>
              <p className="mt-1 font-semibold">{item.farmName || item.sellerName}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Available stock</p>
              <p className="mt-1 font-semibold">{item.stock} {item.unit}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Minimum order</p>
              <p className="mt-1 font-semibold">{item.minOrder} {item.unit}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Seller</p>
              <p className="mt-1 font-semibold">{item.sellerName}</p>
            </div>
          </div>
          {!!item.wholesaleTiers?.length && (
            <div className="rounded-2xl bg-[#eee8da] p-4">
              <p className="mb-3 text-xs font-bold uppercase tracking-[.14em]">
                Better prices for bigger baskets
              </p>
              {item.wholesaleTiers.map((tier, i) => (
                <div key={i} className="flex justify-between border-t border-border/70 py-2 text-sm">
                  <span>{tier.minQuantity}+ {item.unit}</span>
                  <span className="font-bold">{money(tier.unitPrice)} / {item.unit}</span>
                </div>
              ))}
            </div>
          )}
          <div className="mt-6 flex gap-3">
            <div className="flex items-center rounded-full border border-border bg-card">
              <button
                type="button"
                onClick={() => setQty(Math.max(minQty, qty - 1))}
                disabled={qty <= minQty || item.stock < minQty}
                className="grid size-12 place-items-center disabled:opacity-40"
                aria-label="Decrease quantity"
                data-testid="button-decrease-quantity"
              >
                <Minus size={16} />
              </button>
              <input
                value={qty}
                onChange={(e) =>
                  setQty(Math.max(minQty, Math.min(maxQty, Number(e.target.value) || minQty)))
                }
                type="number"
                min={minQty}
                max={maxQty}
                disabled={item.stock < minQty}
                className="w-14 bg-transparent text-center font-bold outline-none"
                aria-label="Quantity"
                data-testid="input-product-quantity"
              />
              <button
                type="button"
                onClick={() => setQty(Math.min(maxQty, qty + 1))}
                disabled={qty >= maxQty || item.stock < minQty}
                className="grid size-12 place-items-center disabled:opacity-40"
                aria-label="Increase quantity"
                data-testid="button-increase-quantity"
              >
                <Plus size={16} />
              </button>
            </div>
            <Button
              onClick={handleAdd}
              disabled={add.isPending || item.stock < minQty || item.stock < qty}
              className="flex-1 bg-primary text-primary-foreground hover:bg-[#214b37]"
              data-testid="button-add-detail-cart"
            >
              <ShoppingBag size={17} />
              {item.stock < minQty
                ? 'Out of stock'
                : add.isPending
                  ? 'Adding to basket'
                  : success
                    ? 'Added to your basket'
                    : 'Add to basket'}
            </Button>
          </div>
          {add.isError && (
            <p className="mt-3 text-sm text-red-700" data-testid="text-add-cart-error">
              Could not add this item. Please try again.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
