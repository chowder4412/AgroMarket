import { useEffect, useRef } from 'react';
import { ClerkProvider, useAuth, useClerk } from '@clerk/react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { setAuthTokenGetter, setBaseUrl } from '@workspace/api-client-react';
import { Route, Switch, Router as WouterRouter, useLocation } from 'wouter';
import { AppFrame } from '@/components/layout';
import {
  apiBaseUrl,
  basePath,
  clerkAppearance,
  clerkProxyUrl,
  clerkPubKey,
  stripBase,
} from '@/lib/clerk-theme';
import { AccountRolePage, SignInPage, SignUpPage } from '@/pages/account';
import { AdminDashboardPage, AdminDisputesPage } from '@/pages/admin';
import { CartPage } from '@/pages/cart';
import { CheckoutPage } from '@/pages/checkout';
import NotFound from '@/pages/not-found';
import { OrderDisputesPage, OrdersPage } from '@/pages/orders';
import { ProductDetails } from '@/pages/product-details';
import { BuyerQuotationResponsesPage, QuotationsPage } from '@/pages/quotations';
import { ProductEditor, SellerDashboard, SellerQuotationsPage } from '@/pages/seller';
import { Storefront } from '@/pages/storefront';

const queryClient = new QueryClient();
setBaseUrl(apiBaseUrl);

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const { getToken } = useAuth();
  const client = useQueryClient();
  const previous = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (previous.current !== undefined && previous.current !== userId) client.clear();
      previous.current = userId;
    });
    return unsubscribe;
  }, [addListener, client]);

  useEffect(() => {
    setAuthTokenGetter(apiBaseUrl ? () => getToken() : null);
    return () => setAuthTokenGetter(null);
  }, [getToken]);

  return null;
}

function AppRoutes() {
  return (
    <Switch>
      <Route path="/" component={() => <AppFrame><Storefront /></AppFrame>} />
      <Route path="/products/:id" component={() => <AppFrame><ProductDetails /></AppFrame>} />
      <Route path="/cart" component={() => <AppFrame><CartPage /></AppFrame>} />
      <Route path="/checkout" component={() => <AppFrame><CheckoutPage /></AppFrame>} />
      <Route path="/orders" component={() => <AppFrame><OrdersPage /></AppFrame>} />
      <Route path="/orders/disputes" component={() => <AppFrame><OrderDisputesPage /></AppFrame>} />
      <Route path="/seller" component={() => <AppFrame><SellerDashboard /></AppFrame>} />
      <Route path="/seller/products/new" component={() => <AppFrame><ProductEditor editing={false} /></AppFrame>} />
      <Route path="/seller/products/:id" component={() => <AppFrame><ProductEditor editing /></AppFrame>} />
      <Route path="/business/quotations" component={() => <AppFrame><QuotationsPage /></AppFrame>} />
      <Route path="/business/quotations/responses" component={() => <AppFrame><BuyerQuotationResponsesPage /></AppFrame>} />
      <Route path="/seller/quotations" component={() => <AppFrame><SellerQuotationsPage /></AppFrame>} />
      <Route path="/account/role" component={() => <AppFrame><AccountRolePage /></AppFrame>} />
      <Route path="/admin" component={() => <AppFrame><AdminDashboardPage /></AppFrame>} />
      <Route path="/admin/disputes" component={() => <AppFrame><AdminDisputesPage /></AppFrame>} />
      <Route path="/sign-in/*?" component={() => <AppFrame><SignInPage /></AppFrame>} />
      <Route path="/sign-up/*?" component={() => <AppFrame><SignUpPage /></AppFrame>} />
      <Route component={() => <AppFrame><NotFound /></AppFrame>} />
    </Switch>
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();
  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: { start: { title: 'Welcome back', subtitle: 'Sign in to your Agrikulture account' } },
        signUp: { start: { title: 'Join Agrikulture', subtitle: 'Buy local. Grow together.' } },
      }}
      routerPush={(to: string) => setLocation(stripBase(to))}
      routerReplace={(to: string) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <AppRoutes />
      </QueryClientProvider>
    </ClerkProvider>
  );
}

export default function App() {
  if (!clerkPubKey) {
    return (
      <main className="shell grid min-h-screen place-items-center py-12">
        <section role="alert" className="max-w-xl rounded-2xl border border-border bg-card p-7">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Setup required</p>
          <h1 className="serif mt-2 text-3xl">Authentication is not configured.</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Set <code>VITE_CLERK_PUBLISHABLE_KEY</code> in the frontend environment, then restart the development server.
          </p>
        </section>
      </main>
    );
  }
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}
