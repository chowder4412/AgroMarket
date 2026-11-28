import { useEffect, useState, type FormEvent } from 'react';
import { useUser } from '@clerk/react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetCartQueryKey,
  getGetPaymentMethodsQueryKey,
  getListOrdersQueryKey,
  useCheckout,
  useGetCart,
  useGetPaymentMethods,
  useVerifyPaystackPayment,
} from '@workspace/api-client-react';
import type { PaymentVerification } from '@workspace/api-client-react';
import { ArrowRight, Check } from 'lucide-react';
import { Link } from 'wouter';
import { Button, Field, Notice, PageTitle, Skeleton } from '@/components/primitives';
import { usePaystackInline } from '@/hooks/use-paystack-inline';
import { money, pretty } from '@/lib/format';

export function CheckoutPage() {
  const cart = useGetCart({ query: { queryKey: getGetCartQueryKey(), retry: false } });
  const checkout = useCheckout();
  const verify = useVerifyPaystackPayment();
  const methods = useGetPaymentMethods({
    query: { queryKey: getGetPaymentMethodsQueryKey(), retry: false },
  });
  const paystackInline = usePaystackInline();
  const { user } = useUser();
  const [address, setAddress] = useState('');
  const [email, setEmail] = useState('');
  const [session, setSession] = useState<Awaited<ReturnType<typeof checkout.mutateAsync>> | null>(null);
  const [payment, setPayment] = useState<PaymentVerification | null>(null);
  const [paymentNotice, setPaymentNotice] = useState('');
  const [paymentError, setPaymentError] = useState('');
  const client = useQueryClient();

  useEffect(() => {
    const primaryEmail = user?.primaryEmailAddress?.emailAddress;
    if (primaryEmail) setEmail(primaryEmail);
  }, [user?.primaryEmailAddress?.emailAddress]);

  const openInlineCheckout = (accessCode: string) => {
    if (!window.PaystackPop) {
      setPaymentError('Paystack checkout could not load. Check your connection and retry.');
      return;
    }
    setPaymentError('');
    setPaymentNotice('');
    new window.PaystackPop().resumeTransaction(accessCode, {
      onSuccess: (transaction) =>
        verify.mutate(
          { data: { reference: transaction.reference } },
          {
            onSuccess: (result) => {
              setPayment(result);
              client.invalidateQueries({ queryKey: getGetCartQueryKey() });
              client.invalidateQueries({ queryKey: getListOrdersQueryKey() });
            },
            onError: () =>
              setPaymentError('We could not verify the payment yet. Retry verification from this page.'),
          },
        ),
      onCancel: () =>
        setPaymentNotice(
          'Payment was not completed. Your order is reserved temporarily; reopen Paystack to continue.',
        ),
      onError: (error) => setPaymentError(error.message || 'Paystack could not open this transaction.'),
    });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (session) {
      openInlineCheckout(session.accessCode);
      return;
    }
    checkout.mutate(
      { data: { deliveryAddress: address, email } },
      {
        onSuccess: (created) => {
          setSession(created);
          client.invalidateQueries({ queryKey: getGetCartQueryKey() });
          openInlineCheckout(created.accessCode);
        },
      },
    );
  };

  if (payment?.status === 'paid') {
    return (
      <main className="shell page-enter py-10 md:py-16">
        <div className="mx-auto max-w-3xl rounded-[28px] border border-border bg-card p-6 sm:p-9">
          <div className="text-center">
            <span className="mx-auto grid size-16 place-items-center rounded-full bg-[#dcebd8] text-primary">
              <Check size={30} />
            </span>
            <p className="mt-5 text-xs font-bold uppercase tracking-[.18em] text-primary">Payment confirmed</p>
            <h1 className="serif mt-2 text-4xl">Your orders are in the books.</h1>
            <p className="mt-3 text-muted-foreground">
              Order group <strong data-testid="text-order-group-number">{payment.orderGroupNumber}</strong>
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Combined order total{' '}
              <strong className="text-foreground" data-testid="text-checkout-grand-total">
                {money(payment.grandTotal)}
              </strong>
            </p>
          </div>
          <section className="mt-8">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="serif text-2xl">Seller orders</h2>
              <span className="text-xs text-muted-foreground">
                {payment.orders.length} seller{payment.orders.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="space-y-3">
              {payment.orders.map((sellerOrder) => (
                <article
                  key={sellerOrder.id}
                  className="rounded-2xl border border-border bg-background p-4"
                  data-testid={`card-checkout-order-${sellerOrder.id}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[.15em] text-primary">
                        {sellerOrder.sellerName}
                      </p>
                      <p className="mt-1 font-bold" data-testid={`text-checkout-order-number-${sellerOrder.id}`}>
                        {sellerOrder.orderNumber}
                      </p>
                    </div>
                    <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold">
                      {pretty(sellerOrder.status)}
                    </span>
                  </div>
                  <div className="mt-3 space-y-1 border-t border-border pt-3">
                    {sellerOrder.items.map((item, index) => (
                      <p key={`${sellerOrder.id}-${item.productId}-${index}`} className="flex justify-between gap-3 text-sm">
                        <span>{item.quantity} × {item.name}</span>
                        <span className="text-muted-foreground">{money(item.unitPrice * item.quantity)}</span>
                      </p>
                    ))}
                  </div>
                  <div className="mt-3 flex justify-between border-t border-border pt-3 text-sm">
                    <span className="text-muted-foreground">Seller order total</span>
                    <strong>{money(sellerOrder.total)}</strong>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <div className="mt-7 flex justify-center">
            <Link
              href="/orders"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-bold text-primary-foreground"
              data-testid="link-view-orders"
            >
              View your orders <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="shell page-enter py-9 md:py-12">
      <PageTitle
        eyebrow="Secure Paystack checkout"
        title="Delivery details"
        description="Your payment is handled securely by Paystack inside this checkout."
      />
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_360px]">
        <form onSubmit={submit} className="space-y-6 rounded-[24px] border border-border bg-card p-5 sm:p-7">
          <label className="block">
            <span className="mb-2 block text-sm font-bold">Delivery address</span>
            <textarea
              required
              minLength={8}
              rows={4}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="House number, street, area, city and state"
              className="w-full resize-y rounded-xl border border-input bg-background px-4 py-3 outline-none focus:ring-2 focus:ring-primary/30"
              data-testid="input-delivery-address"
            />
          </label>
          <Field
            label="Payment email"
            value={email}
            onChange={setEmail}
            type="email"
            required
            testId="input-payment-email"
            placeholder="you@example.com"
          />
          {!methods.isLoading && !methods.data?.paystackAvailable && (
            <Notice>Paystack checkout is not configured for this store yet.</Notice>
          )}
          {methods.isError && <Notice>Paystack options could not be loaded. Please retry.</Notice>}
          {paymentNotice && <Notice tone="info">{paymentNotice}</Notice>}
          {paymentError && <Notice>{paymentError}</Notice>}
          {checkout.isError && (
            <Notice>We couldn&apos;t initialize Paystack checkout. Your basket is unchanged. Please try again.</Notice>
          )}
          {verify.isError && (
            <Notice>We couldn&apos;t verify the payment yet. Reopen Paystack or check your orders before retrying.</Notice>
          )}
          {payment?.status === 'pending' && (
            <Notice tone="info">Paystack is still processing the payment. Do not start a second checkout.</Notice>
          )}
          {payment?.status === 'failed' && (
            <Notice>The payment was not completed. You can reopen this Paystack session.</Notice>
          )}
          <Button
            type="submit"
            disabled={
              checkout.isPending ||
              verify.isPending ||
              !paystackInline.ready ||
              !address.trim() ||
              !email.trim() ||
              !methods.data?.paystackAvailable ||
              (!session && !cart.data?.items?.length)
            }
            className="w-full bg-primary text-primary-foreground hover:bg-[#214b37]"
            data-testid="button-start-paystack-checkout"
          >
            {checkout.isPending
              ? 'Preparing secure checkout…'
              : verify.isPending
                ? 'Verifying payment…'
                : session
                  ? 'Resume Paystack checkout'
                  : paystackInline.failed
                    ? 'Paystack checkout unavailable'
                    : 'Continue with Paystack'}{' '}
            <ArrowRight size={16} />
          </Button>
          {paystackInline.failed && (
            <p className="text-sm text-red-700">
              Paystack&apos;s secure checkout could not load. Check your connection and reload.
            </p>
          )}
        </form>
        <aside className="rounded-[24px] border border-border bg-card p-5">
          <h2 className="serif text-2xl">Your basket</h2>
          {cart.isLoading ? (
            <Skeleton className="mt-4 h-20" />
          ) : cart.isError ? (
            <Notice>
              Sign in to load your basket.{' '}
              <Link href="/sign-in" className="underline" data-testid="link-checkout-sign-in">
                Sign in
              </Link>
            </Notice>
          ) : cart.data?.items?.length ? (
            <>
              <div className="mt-4 space-y-3">
                {cart.data.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex justify-between gap-3 text-sm"
                    data-testid={`text-checkout-item-${item.id}`}
                  >
                    <span>{item.quantity} × {item.name}</span>
                    <span className="font-semibold">{money(item.unitPrice * item.quantity)}</span>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex justify-between border-t border-border pt-4 font-bold">
                <span>Subtotal</span>
                <span>{money(cart.data.subtotal)}</span>
              </div>
            </>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">Your basket is empty.</p>
          )}
        </aside>
      </div>
    </main>
  );
}
