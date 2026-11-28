import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetAdminDashboardQueryKey,
  getListBuyerDisputesQueryKey,
  getListOrdersQueryKey,
  useCreateOrderDispute,
  useListBuyerDisputes,
  useListOrders,
} from '@workspace/api-client-react';
import { ArrowLeft, CircleHelp, MapPin, PackageCheck } from 'lucide-react';
import { Link } from 'wouter';
import { Button, Notice, PageTitle, Skeleton } from '@/components/primitives';
import { money, pretty } from '@/lib/format';

export function OrdersPage() {
  const orders = useListOrders(undefined, { query: { queryKey: getListOrdersQueryKey(), retry: false } });
  return (
    <main className="shell page-enter py-9 md:py-12">
      <PageTitle
        eyebrow="Your market trail"
        title="Orders"
        description="Keep an eye on what is on its way from the farms and suppliers you chose."
        action={
          <Link
            href="/orders/disputes"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-3 text-sm font-bold text-primary"
            data-testid="link-order-support"
          >
            Order support <CircleHelp size={16} />
          </Link>
        }
      />
      {orders.isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
      ) : orders.isError ? (
        <Notice>
          Sign in to see your orders.{' '}
          <Link href="/sign-in" className="ml-2 font-bold underline" data-testid="link-orders-sign-in">
            Sign in
          </Link>
        </Notice>
      ) : !orders.data?.length ? (
        <div className="rounded-[26px] border border-dashed border-border bg-card p-12 text-center">
          <PackageCheck className="mx-auto text-primary" size={32} />
          <h2 className="serif mt-4 text-3xl">Your next good find is out there.</h2>
          <p className="mt-2 text-sm text-muted-foreground">When you place an order, it will show up here.</p>
          <Link
            href="/"
            className="mt-5 inline-flex rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground"
            data-testid="link-shop-from-orders"
          >
            Explore the market
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.data.map((order) => (
            <article
              key={order.id}
              className="rounded-[22px] border border-border bg-card p-5"
              data-testid={`card-order-${order.id}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <div>
                  <p className="text-xs text-muted-foreground">
                    {new Date(order.createdAt).toLocaleDateString('en-NG', { dateStyle: 'medium' })}
                  </p>
                  <h2 className="mt-1 font-bold" data-testid={`text-order-number-${order.id}`}>
                    {order.orderNumber}
                  </h2>
                </div>
                <span className="rounded-full bg-secondary px-3 py-1.5 text-xs font-bold" data-testid={`status-order-${order.id}`}>
                  {pretty(order.status)}
                </span>
              </div>
              <div className="grid gap-4 pt-4 sm:grid-cols-[1fr_auto]">
                <div>
                  {order.items.map((item, index) => (
                    <p key={`${item.productId}-${index}`} className="mb-1 text-sm">
                      {item.quantity} × {item.name}{' '}
                      <span className="text-muted-foreground">from {item.sellerName}</span>
                    </p>
                  ))}
                  <p className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin size={12} />{order.deliveryAddress}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted-foreground">Order total</p>
                  <p className="text-xl font-bold" data-testid={`text-order-total-${order.id}`}>
                    {money(order.total)}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {pretty(order.paymentStatus)} · {pretty(order.paymentMode)}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}

export function OrderDisputesPage() {
  const orders = useListOrders(undefined, { query: { queryKey: getListOrdersQueryKey(), retry: false } });
  const disputes = useListBuyerDisputes({
    query: { queryKey: getListBuyerDisputesQueryKey(), retry: false },
  });
  const create = useCreateOrderDispute();
  const client = useQueryClient();
  const [forms, setForms] = useState<Record<number, { reason: string; details: string }>>({});
  const disputesByOrder = new Map((disputes.data || []).map((dispute) => [dispute.orderId, dispute]));

  const submit = (orderId: number) => {
    const form = forms[orderId];
    if (!form) return;
    create.mutate(
      { id: orderId, data: form },
      {
        onSuccess: () => {
          client.invalidateQueries({ queryKey: getListBuyerDisputesQueryKey() });
          client.invalidateQueries({ queryKey: getGetAdminDashboardQueryKey() });
        },
      },
    );
  };

  const eligibleOrders =
    orders.data?.filter((order) => order.paymentStatus === 'paid' && order.status !== 'cancelled') || [];

  return (
    <main className="shell page-enter py-9 md:py-12">
      <PageTitle
        eyebrow="Buyer support"
        title="Order issues"
        description="Open a case for a paid order. The platform team will review it and record a resolution."
        action={
          <Link
            href="/orders"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-3 text-sm font-bold text-primary"
          >
            <ArrowLeft size={16} />
            Back to orders
          </Link>
        }
      />
      {orders.isLoading || disputes.isLoading ? (
        <Skeleton className="h-40" />
      ) : orders.isError || disputes.isError ? (
        <Notice>
          Sign in to review orders and disputes.{' '}
          <Link href="/sign-in" className="font-bold underline">Sign in</Link>
        </Notice>
      ) : !eligibleOrders.length ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-9 text-center text-sm text-muted-foreground">
          Paid orders eligible for support will appear here.
        </div>
      ) : (
        <div className="space-y-4">
          {eligibleOrders.map((order) => {
            const dispute = disputesByOrder.get(order.id);
            const form = forms[order.id] || { reason: 'item_not_received', details: '' };
            return (
              <article
                key={order.id}
                className="rounded-2xl border border-border bg-card p-5"
                data-testid={`card-order-dispute-${order.id}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground">{order.sellerName}</p>
                    <h2 className="mt-1 font-bold">{order.orderNumber}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {money(order.total)} · {pretty(order.status)}
                    </p>
                  </div>
                  {dispute && (
                    <span
                      className="rounded-full bg-secondary px-3 py-1 text-xs font-bold"
                      data-testid={`status-buyer-dispute-${dispute.id}`}
                    >
                      {pretty(dispute.status)}
                    </span>
                  )}
                </div>
                {dispute ? (
                  <div className="mt-4 rounded-xl bg-secondary/40 p-4 text-sm">
                    <p>
                      <strong>{pretty(dispute.reason)}</strong> · {dispute.details}
                    </p>
                    {dispute.resolutionNote && (
                      <p className="mt-2 text-muted-foreground">Platform note: {dispute.resolutionNote}</p>
                    )}
                  </div>
                ) : (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      submit(order.id);
                    }}
                    className="mt-4 grid gap-3 sm:grid-cols-[220px_1fr_auto] sm:items-end"
                  >
                    <label className="block">
                      <span className="mb-2 block text-sm font-bold">Issue type</span>
                      <select
                        value={form.reason}
                        onChange={(event) =>
                          setForms((current) => ({ ...current, [order.id]: { ...form, reason: event.target.value } }))
                        }
                        className="h-12 w-full rounded-xl border border-input bg-background px-3"
                        data-testid={`select-dispute-reason-${order.id}`}
                      >
                        <option value="item_not_received">Order not received</option>
                        <option value="damaged_items">Damaged items</option>
                        <option value="wrong_items">Wrong items</option>
                        <option value="quantity_issue">Quantity issue</option>
                        <option value="other">Other</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-sm font-bold">What happened?</span>
                      <textarea
                        required
                        minLength={8}
                        maxLength={4000}
                        rows={2}
                        value={form.details}
                        onChange={(event) =>
                          setForms((current) => ({ ...current, [order.id]: { ...form, details: event.target.value } }))
                        }
                        className="w-full rounded-xl border border-input bg-background px-3 py-2"
                        data-testid={`input-dispute-details-${order.id}`}
                      />
                    </label>
                    <Button
                      type="submit"
                      disabled={create.isPending || form.details.trim().length < 8}
                      className="h-12 bg-primary px-4 text-xs text-primary-foreground"
                      data-testid={`button-open-dispute-${order.id}`}
                    >
                      Open case
                    </Button>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
      {create.isError && (
        <div className="mt-4">
          <Notice>We couldn&apos;t open that case. Check whether a dispute already exists for the order.</Notice>
        </div>
      )}
    </main>
  );
}
