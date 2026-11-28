import { useQueryClient } from '@tanstack/react-query';
import {
  getGetCartQueryKey,
  useGetCart,
  useRemoveCartItem,
  useUpdateCartItem,
} from '@workspace/api-client-react';
import { ArrowRight, Minus, Plus, ShoppingCart, Store, X } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { Button, Notice, PageTitle, Skeleton } from '@/components/primitives';
import { money } from '@/lib/format';

export function CartPage() {
  const cart = useGetCart({ query: { queryKey: getGetCartQueryKey(), retry: false } });
  const update = useUpdateCartItem();
  const remove = useRemoveCartItem();
  const client = useQueryClient();
  const [, setLocation] = useLocation();
  const invalidate = () => client.invalidateQueries({ queryKey: getGetCartQueryKey() });

  return (
    <main className="shell page-enter py-9 md:py-12">
      <PageTitle
        eyebrow="Your basket"
        title="Market basket"
        description="One basket, many good local sellers. Your prices stay clear at every step."
      />
      {cart.isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
      ) : cart.isError ? (
        <div className="max-w-xl">
          <Notice>
            Sign in to view your saved basket, or try again in a moment.{' '}
            <button onClick={() => cart.refetch()} className="underline" data-testid="button-retry-cart">
              Retry
            </button>
            <Link href="/sign-in" className="ml-2 font-bold underline" data-testid="link-cart-sign-in">
              Sign in
            </Link>
          </Notice>
        </div>
      ) : !cart.data?.items?.length ? (
        <div className="rounded-[28px] border border-dashed border-border bg-card px-6 py-16 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-secondary text-primary">
            <ShoppingCart size={25} />
          </span>
          <h2 className="serif mt-4 text-3xl">Your basket is ready for good things.</h2>
          <p className="mt-2 text-sm text-muted-foreground">Find something fresh from a farm near you.</p>
          <Link
            href="/"
            className="mt-6 inline-flex rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground"
            data-testid="link-start-shopping"
          >
            Shop the market <ArrowRight size={16} className="ml-2" />
          </Link>
        </div>
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-[1fr_350px]">
          <div className="space-y-3">
            {cart.data.items.map((item) => {
              const minQty = Math.max(1, item.minOrder || 1);
              return (
                <article
                  key={item.id}
                  className="flex gap-4 rounded-2xl border border-border bg-card p-3 sm:p-4"
                  data-testid={`row-cart-item-${item.id}`}
                >
                  <div className="size-24 shrink-0 overflow-hidden rounded-xl bg-secondary sm:size-28">
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-full w-full object-cover"
                        data-testid={`img-cart-item-${item.id}`}
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2">
                      <div>
                        <h2 className="serif text-xl leading-6">{item.name}</h2>
                        <p className="mt-1 text-xs text-muted-foreground">
                          From {item.sellerName} · Min. {minQty} {item.unit}
                        </p>
                      </div>
                      <button
                        onClick={() => remove.mutate({ id: item.id }, { onSuccess: invalidate })}
                        className="self-start rounded-full p-2 text-muted-foreground hover:bg-secondary hover:text-red-700"
                        aria-label={`Remove ${item.name}`}
                        data-testid={`button-remove-cart-item-${item.id}`}
                      >
                        <X size={16} />
                      </button>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center rounded-full border border-border">
                        <button
                          onClick={() =>
                            update.mutate(
                              { id: item.id, data: { quantity: Math.max(minQty, item.quantity - 1) } },
                              { onSuccess: invalidate },
                            )
                          }
                          disabled={item.quantity <= minQty || update.isPending}
                          className="grid size-9 place-items-center disabled:opacity-40"
                          aria-label="Decrease item quantity"
                          data-testid={`button-decrease-cart-${item.id}`}
                        >
                          <Minus size={14} />
                        </button>
                        <span className="min-w-8 text-center text-sm font-bold" data-testid={`text-cart-quantity-${item.id}`}>
                          {item.quantity}
                        </span>
                        <button
                          onClick={() =>
                            update.mutate(
                              { id: item.id, data: { quantity: Math.min(item.stock, item.quantity + 1) } },
                              { onSuccess: invalidate },
                            )
                          }
                          disabled={item.quantity >= item.stock || update.isPending}
                          className="grid size-9 place-items-center disabled:opacity-40"
                          aria-label="Increase item quantity"
                          data-testid={`button-increase-cart-${item.id}`}
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                      <div className="text-right">
                        <div className="font-bold">{money(item.unitPrice * item.quantity)}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {money(item.unitPrice)} / {item.unit}
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <aside className="rounded-[24px] border border-border bg-card p-5 lg:sticky lg:top-24">
            <h2 className="serif text-2xl">Basket summary</h2>
            <div className="mt-5 flex justify-between text-sm">
              <span>Items subtotal</span>
              <span className="font-semibold">{money(cart.data.subtotal)}</span>
            </div>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              Delivery details and any applicable delivery costs are confirmed at checkout.
            </p>
            <div className="mt-4 flex justify-between border-t border-border pt-4">
              <span className="font-bold">Subtotal</span>
              <strong className="text-xl">{money(cart.data.subtotal)}</strong>
            </div>
            <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
              <Store size={14} />
              {cart.data.sellerCount} local seller{cart.data.sellerCount === 1 ? '' : 's'}
            </p>
            <Button
              onClick={() => setLocation('/checkout')}
              className="mt-5 w-full bg-primary text-primary-foreground hover:bg-[#214b37]"
              data-testid="button-proceed-checkout"
            >
              Continue to checkout <ArrowRight size={16} />
            </Button>
            <Link href="/" className="mt-4 block text-center text-sm font-semibold text-primary" data-testid="link-continue-shopping">
              Continue shopping
            </Link>
          </aside>
        </div>
      )}
      {(update.isError || remove.isError) && (
        <p className="mt-4 text-sm text-red-700" data-testid="text-cart-mutation-error">
          We couldn&apos;t update your basket. Please try again.
        </p>
      )}
    </main>
  );
}
