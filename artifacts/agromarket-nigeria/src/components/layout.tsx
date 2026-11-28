import { useState, type ReactNode } from 'react';
import { useClerk, useUser } from '@clerk/react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetAccountQueryKey,
  getGetCartQueryKey,
  getGetPaystackPaymentSessionQueryKey,
  getListOrdersQueryKey,
  useGetAccount,
  useGetCart,
  useGetPaystackPaymentSession,
  useListOrders,
  useVerifyPaystackPayment,
} from '@workspace/api-client-react';
import { Menu, ShoppingCart, Sprout, X } from 'lucide-react';
import { Link } from 'wouter';
import { Button } from '@/components/primitives';
import { usePaystackInline } from '@/hooks/use-paystack-inline';
import { basePath } from '@/lib/clerk-theme';
import { money } from '@/lib/format';

export function LogoutButton() {
  const { signOut } = useClerk();
  return (
    <button
      type="button"
      onClick={() => signOut({ redirectUrl: basePath || '/' })}
      className="text-sm font-semibold text-primary"
      data-testid="button-sign-out"
    >
      Sign out
    </button>
  );
}

function Header() {
  const { isSignedIn, user } = useUser();
  const account = useGetAccount({
    query: { enabled: !!isSignedIn, queryKey: getGetAccountQueryKey(), retry: false },
  });
  const { data: cart } = useGetCart({
    query: { queryKey: getGetCartQueryKey(), enabled: !!isSignedIn, retry: false },
  });
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur-xl">
      <div className="shell flex h-[72px] items-center justify-between gap-4">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 text-foreground" data-testid="link-home">
          <span className="grid size-10 place-items-center rounded-[14px] bg-primary text-primary-foreground">
            <Sprout size={22} strokeWidth={2.2} />
          </span>
          <span className="leading-tight">
            <span className="block text-[17px] font-bold tracking-tight">Agrikulture</span>
            <span className="block text-[10px] font-semibold uppercase tracking-[.21em] text-muted-foreground">
              Nigeria
            </span>
          </span>
        </Link>
        <nav
          className={`${
            menuOpen
              ? 'absolute left-0 right-0 top-[72px] flex flex-col border-b border-border bg-background p-4 shadow-lg'
              : 'hidden'
          } items-center gap-1 md:static md:flex md:flex-row md:border-0 md:bg-transparent md:p-0 md:shadow-none`}
        >
          <Link onClick={() => setMenuOpen(false)} href="/" className="rounded-full px-4 py-2 text-sm font-semibold hover:bg-secondary/70" data-testid="link-discover">
            Discover
          </Link>
          <Link onClick={() => setMenuOpen(false)} href="/business/quotations" className="rounded-full px-4 py-2 text-sm font-semibold hover:bg-secondary/70" data-testid="link-bulk-buying">
            Bulk buying
          </Link>
          <Link onClick={() => setMenuOpen(false)} href="/seller" className="rounded-full px-4 py-2 text-sm font-semibold hover:bg-secondary/70" data-testid="link-sell">
            Sell with us
          </Link>
          <Link onClick={() => setMenuOpen(false)} href="/orders" className="rounded-full px-4 py-2 text-sm font-semibold hover:bg-secondary/70" data-testid="link-orders">
            Orders
          </Link>
          <Link onClick={() => setMenuOpen(false)} href="/account/role" className="rounded-full px-4 py-2 text-sm font-semibold hover:bg-secondary/70" data-testid="link-account-type">
            Account type
          </Link>
          {isSignedIn ? (
            <div className="mt-2 flex w-full flex-col items-center gap-2 border-t border-border pt-3 md:hidden">
              <span className="max-w-56 truncate text-xs font-semibold text-muted-foreground">
                {user?.firstName || user?.primaryEmailAddress?.emailAddress}
              </span>
              {account.data?.roles.includes('admin') && (
                <Link onClick={() => setMenuOpen(false)} href="/admin" className="rounded-full px-4 py-1.5 text-sm font-semibold text-primary hover:bg-secondary/70">
                  Admin desk
                </Link>
              )}
              {account.data?.roles.some((role) => role === 'farmer' || role === 'supplier') && (
                <Link onClick={() => setMenuOpen(false)} href="/seller/quotations" className="rounded-full px-4 py-1.5 text-sm font-semibold text-primary hover:bg-secondary/70">
                  Quote requests
                </Link>
              )}
              <LogoutButton />
            </div>
          ) : (
            <Link
              onClick={() => setMenuOpen(false)}
              href="/sign-in"
              className="mt-2 rounded-full bg-primary px-5 py-2 text-sm font-bold text-primary-foreground sm:hidden"
              data-testid="link-mobile-sign-in"
            >
              Sign in
            </Link>
          )}
        </nav>
        <div className="flex items-center gap-2">
          <Link
            href="/cart"
            className="relative inline-flex size-11 items-center justify-center rounded-full border border-border bg-card hover:bg-secondary"
            aria-label="Open cart"
            data-testid="link-cart"
          >
            <ShoppingCart size={19} />
            <span
              className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-white"
              data-testid="text-cart-count"
            >
              {cart?.items?.reduce((sum, item) => sum + item.quantity, 0) || 0}
            </span>
          </Link>
          {!isSignedIn && (
            <Link
              href="/sign-in"
              className="hidden rounded-full px-4 py-2 text-sm font-bold text-primary hover:bg-secondary/70 sm:inline-flex"
              data-testid="link-sign-in"
            >
              Sign in
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            className="grid size-11 place-items-center rounded-full border border-border bg-card md:hidden"
            aria-label="Toggle menu"
            data-testid="button-mobile-menu"
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-20 border-t border-border bg-[#eae7d9] py-10">
      <div className="shell flex flex-col justify-between gap-7 md:flex-row md:items-center">
        <div>
          <div className="serif text-2xl">Good food, closer to home.</div>
          <p className="mt-1 text-sm text-muted-foreground">A more direct way to buy from Nigerian farms.</p>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold">
          <Link href="/" data-testid="footer-link-discover">Discover</Link>
          <Link href="/business/quotations" data-testid="footer-link-quotations">Bulk orders</Link>
          <Link href="/seller" data-testid="footer-link-seller">For sellers</Link>
          <Link href="/orders" data-testid="footer-link-orders">Your orders</Link>
        </div>
      </div>
    </footer>
  );
}

function AccountControls() {
  const { isSignedIn, user } = useUser();
  const account = useGetAccount({
    query: { enabled: !!isSignedIn, queryKey: getGetAccountQueryKey(), retry: false },
  });
  if (!isSignedIn) return null;
  return (
    <div className="hidden items-center justify-end gap-3 border-b border-border bg-card/70 px-5 py-2 md:flex">
      <span className="max-w-36 truncate text-xs font-semibold text-muted-foreground">
        {user?.firstName || user?.primaryEmailAddress?.emailAddress}
      </span>
      {account.data?.roles.includes('admin') && (
        <Link href="/admin" className="text-sm font-semibold text-primary" data-testid="link-admin-dashboard">
          Admin desk
        </Link>
      )}
      {account.data?.roles.some((role) => role === 'farmer' || role === 'supplier') && (
        <Link href="/seller/quotations" className="text-sm font-semibold text-primary" data-testid="link-seller-quotations">
          Quote requests
        </Link>
      )}
      <LogoutButton />
    </div>
  );
}

function PendingPaystackPaymentButton({ orderId }: { orderId: number }) {
  const inline = usePaystackInline();
  const session = useGetPaystackPaymentSession(orderId, {
    query: { queryKey: getGetPaystackPaymentSessionQueryKey(orderId), enabled: false, retry: false },
  });
  const verify = useVerifyPaystackPayment();
  const client = useQueryClient();
  const [message, setMessage] = useState('');

  const resume = async () => {
    setMessage('');
    const result = await session.refetch();
    if (!result.data) {
      setMessage(result.error instanceof Error ? result.error.message : 'This Paystack session is unavailable.');
      return;
    }
    if (!window.PaystackPop) {
      setMessage('Paystack checkout could not load. Check your connection and retry.');
      return;
    }
    new window.PaystackPop().resumeTransaction(result.data.accessCode, {
      onSuccess: (transaction) =>
        verify.mutate(
          { data: { reference: transaction.reference } },
          {
            onSuccess: (payment) => {
              setMessage(
                payment.status === 'paid'
                  ? 'Payment confirmed.'
                  : 'Payment is still processing. Check your orders shortly.',
              );
              client.invalidateQueries({ queryKey: getListOrdersQueryKey() });
            },
            onError: () => setMessage('We could not verify this payment yet. Check your orders before retrying.'),
          },
        ),
      onCancel: () => setMessage('Payment was not completed. Your Paystack session remains available.'),
      onError: (error) => setMessage(error.message || 'Paystack could not open this transaction.'),
    });
  };

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        type="button"
        onClick={resume}
        disabled={!inline.ready || session.isFetching || verify.isPending}
        className="bg-primary px-4 py-2.5 text-xs text-primary-foreground"
        data-testid={`button-resume-payment-${orderId}`}
      >
        {session.isFetching || verify.isPending ? 'Checking payment…' : 'Resume Paystack payment'}
      </Button>
      {message && (
        <span role="status" className="text-xs text-muted-foreground">
          {message}
        </span>
      )}
    </div>
  );
}

function PendingPaymentRecovery() {
  const { isSignedIn } = useUser();
  const orders = useListOrders(undefined, {
    query: { queryKey: getListOrdersQueryKey(), enabled: !!isSignedIn, retry: false },
  });
  const pending =
    orders.data?.filter(
      (order) => order.paymentMode === 'provider_pending' && order.paymentStatus === 'pending',
    ) || [];
  if (!pending.length) return null;

  return (
    <section
      aria-label="Pending Paystack payments"
      className="border-b border-[#d8b88d] bg-[#fff5e5] text-[#644b2d]"
    >
      {pending.map((order) => (
        <div key={order.id} className="shell flex flex-wrap items-center justify-between gap-3 py-3">
          <p className="text-sm">
            Payment pending for <strong>{order.orderNumber}</strong> · {money(order.total)}
          </p>
          <PendingPaystackPaymentButton orderId={order.id} />
        </div>
      ))}
    </section>
  );
}

export function AppFrame({ children }: { children: ReactNode }) {
  return (
    <>
      <Header />
      <AccountControls />
      <PendingPaymentRecovery />
      {children}
      <Footer />
    </>
  );
}
