import { useState, type FormEvent } from 'react';
import { useUser } from '@clerk/react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetPaymentMethodsQueryKey,
  getListOrdersQueryKey,
  getListQuotationsQueryKey,
  useCreateQuotation,
  useGetPaymentMethods,
  useListProducts,
  useListQuotations,
  useUpdateQuotationResponse,
  useVerifyPaystackPayment,
} from '@workspace/api-client-react';
import { ArrowLeft, ArrowRight, Plus, Store, X } from 'lucide-react';
import { Link } from 'wouter';
import { Button, Field, Notice, PageTitle, Skeleton } from '@/components/primitives';
import { usePaystackInline } from '@/hooks/use-paystack-inline';
import { money, pretty } from '@/lib/format';

export function QuotationsPage() {
  const products = useListProducts();
  const quotes = useListQuotations({
    query: { queryKey: getListQuotationsQueryKey(), retry: false },
  });
  const create = useCreateQuotation();
  const client = useQueryClient();
  const [businessName, setBusinessName] = useState('');
  const [notes, setNotes] = useState('');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [lines, setLines] = useState<{ productId: number; quantity: number }[]>([]);
  const [sent, setSent] = useState(false);

  const addLine = () => {
    if (!productId || Number(quantity) < 1) return;
    const pid = Number(productId);
    setLines((prev) => [...prev.filter((line) => line.productId !== pid), { productId: pid, quantity: Number(quantity) }]);
    setProductId('');
    setQuantity('1');
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate(
      { data: { businessName, notes, items: lines } },
      {
        onSuccess: () => {
          setSent(true);
          setLines([]);
          setBusinessName('');
          setNotes('');
          client.invalidateQueries({ queryKey: getListQuotationsQueryKey() });
        },
      },
    );
  };

  const lineItems = lines.map((line) => ({
    ...line,
    product: products.data?.find((p) => p.id === line.productId),
  }));

  return (
    <main className="shell page-enter py-9 md:py-12">
      <PageTitle
        eyebrow="For kitchens, shops & makers"
        title="Buy in a bigger way."
        description="Tell suppliers what you need and request a quote for your business. No commitment until you agree to a quote."
        action={
          <Link
            href="/business/quotations/responses"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-3 text-sm font-bold text-primary"
            data-testid="link-quotation-responses"
          >
            View supplier responses <ArrowRight size={16} />
          </Link>
        }
      />
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_.85fr]">
        <form onSubmit={submit} className="space-y-5 rounded-[24px] border border-border bg-card p-5 md:p-7">
          <div className="flex items-center gap-3 rounded-xl bg-[#eee8da] p-4 text-sm">
            <Store size={20} className="text-primary" />
            <p>Build a list of products and quantities, then send a single request.</p>
          </div>
          <Field
            label="Business name"
            value={businessName}
            onChange={setBusinessName}
            required
            testId="input-business-name"
            placeholder="Your kitchen, shop or company"
          />
          <div className="grid grid-cols-[1fr_90px_auto] items-end gap-2">
            <label className="block min-w-0">
              <span className="mb-2 block text-sm font-bold">Product</span>
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="h-12 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-sm"
                data-testid="select-quote-product"
              >
                <option value="">Choose a listing</option>
                {products.data?.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} · {money(product.price)}/{product.unit}
                  </option>
                ))}
              </select>
            </label>
            <Field label="Qty" value={quantity} onChange={setQuantity} type="number" min="1" testId="input-quote-quantity" />
            <Button
              type="button"
              onClick={addLine}
              className="h-12 bg-secondary px-4 text-secondary-foreground"
              data-testid="button-add-quote-item"
            >
              <Plus size={17} />
              Add
            </Button>
          </div>
          {lines.length > 0 && (
            <div className="space-y-2 rounded-xl bg-secondary/40 p-3">
              {lineItems.map((line) => (
                <div
                  key={line.productId}
                  className="flex items-center justify-between gap-3 rounded-lg bg-card px-3 py-2 text-sm"
                  data-testid={`row-quote-item-${line.productId}`}
                >
                  <span>
                    {line.product?.name || `Product ${line.productId}`}{' '}
                    <span className="text-muted-foreground">× {line.quantity}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setLines((prev) => prev.filter((item) => item.productId !== line.productId))}
                    className="p-1 text-muted-foreground hover:text-red-700"
                    aria-label="Remove quote line"
                    data-testid={`button-remove-quote-item-${line.productId}`}
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <label className="block">
            <span className="mb-2 block text-sm font-bold">
              Notes for suppliers <span className="font-normal text-muted-foreground">(optional)</span>
            </span>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Delivery timing, preferred grade, or anything else to know."
              className="w-full rounded-xl border border-input bg-background px-4 py-3 outline-none focus:ring-2 focus:ring-primary/30"
              data-testid="input-quotation-notes"
            />
          </label>
          {sent && <Notice tone="success">Your quote request is in. Suppliers will review the quantities.</Notice>}
          {create.isError && <Notice>Your quote request could not be sent. Please try again.</Notice>}
          {products.isError && <Notice>Products could not load. Please refresh and try again.</Notice>}
          <Button
            type="submit"
            disabled={create.isPending || !businessName.trim() || lines.length === 0}
            className="w-full bg-primary text-primary-foreground hover:bg-[#214b37]"
            data-testid="button-submit-quotation"
          >
            {create.isPending ? 'Sending request…' : 'Send quote request'} <ArrowRight size={16} />
          </Button>
        </form>
        <section>
          <div className="mb-4">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Your requests</p>
            <h2 className="serif mt-1 text-3xl">Quote history</h2>
          </div>
          {quotes.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-24" />
              <Skeleton className="h-24" />
            </div>
          ) : quotes.isError ? (
            <Notice>
              Sign in to view your quotation requests.{' '}
              <Link href="/sign-in" className="font-bold underline" data-testid="link-quote-sign-in">
                Sign in
              </Link>
            </Notice>
          ) : !quotes.data?.length ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
              Your requests and supplier responses will appear here.
            </div>
          ) : (
            <div className="space-y-3">
              {quotes.data.map((quote) => (
                <article
                  key={quote.id}
                  className="rounded-2xl border border-border bg-card p-4"
                  data-testid={`card-quotation-${quote.id}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold">{quote.businessName}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {new Date(quote.createdAt).toLocaleDateString('en-NG', { dateStyle: 'medium' })}
                      </p>
                    </div>
                    <span
                      className="rounded-full bg-secondary px-3 py-1 text-xs font-bold"
                      data-testid={`status-quotation-${quote.id}`}
                    >
                      {pretty(quote.status)}
                    </span>
                  </div>
                  <p className="mt-3 text-sm">
                    {quote.items.map((item) => `${item.quantity} × ${item.name}`).join(' · ')}
                  </p>
                  {quote.notes && <p className="mt-2 text-xs text-muted-foreground">{quote.notes}</p>}
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export function BuyerQuotationResponsesPage() {
  const quotes = useListQuotations({
    query: { queryKey: getListQuotationsQueryKey(), retry: false },
  });
  const methods = useGetPaymentMethods({
    query: { queryKey: getGetPaymentMethodsQueryKey(), retry: false },
  });
  const paystackInline = usePaystackInline();
  const verify = useVerifyPaystackPayment();
  const { user } = useUser();
  const update = useUpdateQuotationResponse();
  const client = useQueryClient();
  const [checkoutInputs, setCheckoutInputs] = useState<Record<number, { deliveryAddress: string; email: string }>>({});
  const [sessions, setSessions] = useState<Record<number, { accessCode: string; reference: string; orderGroupNumber: string }>>({});
  const [completedGroups, setCompletedGroups] = useState<Record<number, string>>({});
  const [paymentErrors, setPaymentErrors] = useState<Record<number, string>>({});
  const [paymentNotices, setPaymentNotices] = useState<Record<number, string>>({});

  const checkoutFor = (id: number) =>
    checkoutInputs[id] ?? {
      deliveryAddress: '',
      email: user?.primaryEmailAddress?.emailAddress || '',
    };

  const openInline = (id: number, accessCode: string) => {
    if (!window.PaystackPop) {
      setPaymentErrors((current) => ({
        ...current,
        [id]: 'Paystack checkout could not load. Check your connection and retry.',
      }));
      return;
    }
    setPaymentErrors((current) => ({ ...current, [id]: '' }));
    new window.PaystackPop().resumeTransaction(accessCode, {
      onSuccess: (transaction) =>
        verify.mutate(
          { data: { reference: transaction.reference } },
          {
            onSuccess: (result) => {
              client.invalidateQueries({ queryKey: getListQuotationsQueryKey() });
              client.invalidateQueries({ queryKey: getListOrdersQueryKey() });
              if (result.status === 'paid') {
                setCompletedGroups((current) => ({ ...current, [id]: result.orderGroupNumber }));
              } else {
                setPaymentNotices((current) => ({
                  ...current,
                  [id]: 'Paystack is still processing the payment. Check your orders before retrying.',
                }));
              }
            },
            onError: () =>
              setPaymentErrors((current) => ({
                ...current,
                [id]: 'Payment could not be verified yet. Check your orders before retrying.',
              })),
          },
        ),
      onCancel: () =>
        setPaymentNotices((current) => ({
          ...current,
          [id]: 'Payment was not completed. Resume this Paystack session to continue.',
        })),
      onError: (error) =>
        setPaymentErrors((current) => ({
          ...current,
          [id]: error.message || 'Paystack could not open this transaction.',
        })),
    });
  };

  const decide = (id: number, responseId: number, status: 'accepted' | 'declined') => {
    const checkout = checkoutFor(id);
    update.mutate(
      {
        id,
        responseId,
        data: {
          status,
          ...(status === 'accepted'
            ? { deliveryAddress: checkout.deliveryAddress, email: checkout.email }
            : {}),
        },
      },
      {
        onSuccess: (result) => {
          client.invalidateQueries({ queryKey: getListQuotationsQueryKey() });
          client.invalidateQueries({ queryKey: getListOrdersQueryKey() });
          if (status === 'accepted' && result.accessCode && result.reference && result.orderGroupNumber) {
            const session = {
              accessCode: result.accessCode,
              reference: result.reference,
              orderGroupNumber: result.orderGroupNumber,
            };
            setSessions((current) => ({ ...current, [id]: session }));
            openInline(id, session.accessCode);
          }
        },
      },
    );
  };

  return (
    <main className="shell page-enter py-9 md:py-12">
      <PageTitle
        eyebrow="Business buying"
        title="Supplier responses"
        description="Compare supplier totals and record which offer you want to proceed with."
        action={
          <Link
            href="/business/quotations"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-3 text-sm font-bold text-primary"
          >
            <ArrowLeft size={16} />
            Back to requests
          </Link>
        }
      />
      {methods.isError && (
        <Notice>Paystack payment options could not be loaded. Retry after checking your connection.</Notice>
      )}
      {quotes.isLoading ? (
        <Skeleton className="h-40" />
      ) : quotes.isError ? (
        <Notice>
          Sign in as a business buyer to view supplier responses.{' '}
          <Link href="/sign-in" className="font-bold underline">Sign in</Link>
        </Notice>
      ) : !quotes.data?.length ? (
        <p className="text-sm text-muted-foreground">Send a request to receive supplier responses.</p>
      ) : (
        <div className="space-y-4">
          {quotes.data.map((quote) => {
            const checkout = checkoutFor(quote.id);
            const openResponses =
              quote.responses.some((response) => response.status === 'quoted') &&
              quote.status !== 'accepted' &&
              quote.status !== 'declined';
            const canPay = !!methods.data?.paystackAvailable && !!checkout.email.trim() && paystackInline.ready;
            return (
              <article
                key={quote.id}
                className="rounded-2xl border border-border bg-card p-5"
                data-testid={`card-buyer-quotation-${quote.id}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="serif text-2xl">{quote.businessName}</h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {new Date(quote.createdAt).toLocaleDateString('en-NG', { dateStyle: 'medium' })}
                    </p>
                  </div>
                  <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold">
                    {pretty(quote.status)}
                  </span>
                </div>
                <div className="mt-4 space-y-3">
                  {quote.responses.length ? (
                    quote.responses.map((response) => (
                      <div
                        key={response.id}
                        className="rounded-xl border border-border bg-background p-4"
                        data-testid={`card-quotation-response-${response.id}`}
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                          <div className="min-w-0 flex-1">
                            <p className="font-bold">{response.sellerName}</p>
                            <p className="mt-1 text-lg font-bold">
                              {response.totalNgn === null ? 'Declined' : money(response.totalNgn)}
                            </p>
                            {response.message && (
                              <p className="mt-1 text-sm text-muted-foreground">{response.message}</p>
                            )}
                          </div>
                          <span className="w-fit rounded-full bg-secondary px-3 py-1 text-xs font-bold">
                            {pretty(response.status)}
                          </span>
                          {response.status === 'quoted' && openResponses && (
                            <div className="flex gap-2">
                              <Button
                                onClick={() => decide(quote.id, response.id, 'accepted')}
                                disabled={update.isPending || checkout.deliveryAddress.trim().length < 8 || !canPay}
                                className="bg-primary px-4 py-2.5 text-xs text-primary-foreground"
                                data-testid={`button-accept-quotation-${response.id}`}
                              >
                                {paystackInline.ready ? 'Accept & pay with Paystack' : 'Loading secure checkout…'}
                              </Button>
                              <Button
                                onClick={() => decide(quote.id, response.id, 'declined')}
                                disabled={update.isPending}
                                className="border border-border bg-card px-4 py-2.5 text-xs"
                                data-testid={`button-decline-response-${response.id}`}
                              >
                                Decline
                              </Button>
                            </div>
                          )}
                        </div>
                        {!!response.items.length && (
                          <div className="mt-3 divide-y divide-border rounded-lg border border-border">
                            {response.items.map((item) => (
                              <div key={item.quotationItemId} className="flex justify-between gap-3 px-3 py-2 text-sm">
                                <span>
                                  {item.quantity} × {item.name} · {money(item.unitPriceNgn)}/{item.unit}
                                </span>
                                <span className="font-semibold">{money(item.quantity * item.unitPriceNgn)}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="rounded-xl bg-secondary/40 p-4 text-sm text-muted-foreground">
                      No suppliers have responded yet.
                    </p>
                  )}
                </div>
                {openResponses && (
                  <div className="mt-4 grid gap-3 rounded-xl bg-secondary/40 p-4 md:grid-cols-2">
                    <Field
                      label="Delivery address"
                      value={checkout.deliveryAddress}
                      onChange={(value) =>
                        setCheckoutInputs((current) => ({ ...current, [quote.id]: { ...checkout, deliveryAddress: value } }))
                      }
                      required
                      testId={`input-quote-delivery-address-${quote.id}`}
                      placeholder="Street, area, city and state"
                    />
                    <Field
                      label="Payment email"
                      value={checkout.email}
                      onChange={(value) =>
                        setCheckoutInputs((current) => ({ ...current, [quote.id]: { ...checkout, email: value } }))
                      }
                      type="email"
                      required
                      testId={`input-quote-payment-email-${quote.id}`}
                      placeholder="you@example.com"
                    />
                  </div>
                )}
                {sessions[quote.id] && !completedGroups[quote.id] && (
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Button
                      type="button"
                      onClick={() => openInline(quote.id, sessions[quote.id].accessCode)}
                      disabled={!paystackInline.ready || verify.isPending}
                      className="bg-primary px-4 py-2.5 text-xs text-primary-foreground"
                      data-testid={`button-resume-quotation-payment-${quote.id}`}
                    >
                      Resume Paystack checkout
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      Order group {sessions[quote.id].orderGroupNumber}
                    </span>
                  </div>
                )}
                {completedGroups[quote.id] && (
                  <div className="mt-4">
                    <Notice tone="success">
                      Payment confirmed for order {completedGroups[quote.id]}.{' '}
                      <Link href="/orders" className="font-bold underline">View your orders</Link>
                    </Notice>
                  </div>
                )}
                {paymentNotices[quote.id] && (
                  <div className="mt-4"><Notice tone="info">{paymentNotices[quote.id]}</Notice></div>
                )}
                {paymentErrors[quote.id] && (
                  <div className="mt-4"><Notice>{paymentErrors[quote.id]}</Notice></div>
                )}
                {update.isError && (
                  <div className="mt-3">
                    <Notice>We couldn&apos;t save that decision or create the order. Please try again.</Notice>
                  </div>
                )}
                {quote.status === 'accepted' && !completedGroups[quote.id] && (
                  <p className="mt-4 text-sm text-muted-foreground">This supplier quote has been accepted.</p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
