import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetAccountQueryKey,
  getGetAdminDashboardQueryKey,
  getListAdminDisputesQueryKey,
  getListBuyerDisputesQueryKey,
  getListSellerVerificationsQueryKey,
  useGetAccount,
  useGetAdminDashboard,
  useListAdminDisputes,
  useListSellerVerifications,
  useUpdateOrderDispute,
  useUpdateSellerVerification,
} from '@workspace/api-client-react';
import { ArrowDown, ArrowLeft, BadgeCheck, Box, Check, CircleHelp, Clock3, ShieldCheck, Store } from 'lucide-react';
import { Link } from 'wouter';
import { Button, Notice, PageTitle, Skeleton } from '@/components/primitives';
import { money, pretty } from '@/lib/format';

export function AdminDashboardPage() {
  const account = useGetAccount({ query: { queryKey: getGetAccountQueryKey(), retry: false } });
  const isAdmin = account.data?.roles?.includes('admin') ?? false;
  const dashboard = useGetAdminDashboard({
    query: { queryKey: getGetAdminDashboardQueryKey(), enabled: isAdmin, retry: false },
  });
  const verifications = useListSellerVerifications(undefined, {
    query: { queryKey: getListSellerVerificationsQueryKey(), enabled: isAdmin, retry: false },
  });
  const update = useUpdateSellerVerification();
  const client = useQueryClient();
  const [feedback, setFeedback] = useState('');

  const review = (id: number, status: 'approved' | 'rejected') =>
    update.mutate(
      { id, data: { status } },
      {
        onSuccess: () => {
          setFeedback(`Verification ${status}.`);
          client.invalidateQueries({ queryKey: getGetAdminDashboardQueryKey() });
          client.invalidateQueries({ queryKey: getListSellerVerificationsQueryKey() });
        },
      },
    );

  if (account.isLoading) {
    return (
      <main className="shell py-12">
        <Skeleton className="h-40" />
      </main>
    );
  }
  if (account.isError) {
    return (
      <main className="shell page-enter py-12">
        <PageTitle eyebrow="Platform operations" title="Admin verification" />
        <Notice>
          Sign in with an authorized admin account to access verification review.{' '}
          <Link href="/sign-in" className="font-bold underline" data-testid="link-admin-sign-in">
            Sign in
          </Link>
        </Notice>
      </main>
    );
  }
  if (!isAdmin) {
    return (
      <main className="shell page-enter py-12">
        <PageTitle
          eyebrow="Platform operations"
          title="Admin verification"
          description="This workspace is restricted to platform admin accounts."
        />
        <div className="max-w-xl">
          <Notice tone="info">
            Your account does not have admin access. Admin access cannot be selected from account setup.{' '}
            <Link href="/account/role" className="ml-1 font-bold underline" data-testid="link-role-setup-from-admin">
              Review account setup
            </Link>
          </Notice>
        </div>
      </main>
    );
  }

  const metrics = dashboard.data
    ? [
        ['Pending verifications', dashboard.data.pendingVerifications, <ShieldCheck size={18} />],
        ['Active listings', dashboard.data.activeListings, <Box size={18} />],
        ['Flagged payments', dashboard.data.flaggedPayments, <CircleHelp size={18} />],
        ['Open disputes', dashboard.data.openDisputes, <Clock3 size={18} />],
        ['Gross merchandise value', money(dashboard.data.grossMerchandiseValueNgn), <ArrowDown size={18} />],
      ]
    : [];

  return (
    <main className="shell page-enter py-9 md:py-12">
      <PageTitle
        eyebrow="Platform operations"
        title="Verification desk"
        description="Review seller applications and keep trust signals current across the marketplace."
        action={
          <Link
            href="/admin/disputes"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-3 text-sm font-bold text-primary"
            data-testid="link-admin-disputes"
          >
            Dispute desk <CircleHelp size={16} />
          </Link>
        }
      />
      {dashboard.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
      ) : dashboard.isError ? (
        <Notice>Admin dashboard metrics could not be loaded. Please retry.</Notice>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {metrics.map(([label, value, icon]) => (
            <div
              key={String(label)}
              className="rounded-[20px] border border-border bg-card p-4"
              data-testid={`metric-admin-${String(label).toLowerCase().replaceAll(' ', '-')}`}
            >
              <span className="grid size-9 place-items-center rounded-xl bg-secondary text-primary">
                {icon}
              </span>
              <p className="mt-3 text-xs font-semibold text-muted-foreground">{label}</p>
              <p className="serif mt-1 text-2xl">{value}</p>
            </div>
          ))}
        </div>
      )}
      <section className="mt-10">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Trust & safety</p>
            <h2 className="serif mt-1 text-3xl">Seller verification requests</h2>
          </div>
          <span className="text-xs text-muted-foreground">
            {verifications.data?.filter((entry) => entry.status === 'pending').length ?? 0} awaiting review
          </span>
        </div>
        {feedback && <div className="mb-4"><Notice tone="success">{feedback}</Notice></div>}
        {update.isError && <div className="mb-4"><Notice>That decision could not be saved. Please try again.</Notice></div>}
        {verifications.isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        ) : verifications.isError ? (
          <Notice>Verification requests could not be loaded. Refresh to try again.</Notice>
        ) : !verifications.data?.length ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-9 text-center">
            <BadgeCheck size={28} className="mx-auto text-primary" />
            <p className="mt-3 font-semibold">No verification requests to review.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {verifications.data.map((entry) => (
              <article
                key={entry.id}
                className="flex flex-col gap-4 rounded-[20px] border border-border bg-card p-5 sm:flex-row sm:items-center"
                data-testid={`card-verification-${entry.id}`}
              >
                <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-secondary text-primary">
                  <Store size={21} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold">{entry.businessName}</h3>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                        entry.status === 'pending'
                          ? 'bg-[#fff0d6] text-[#785728]'
                          : entry.status === 'approved'
                            ? 'bg-[#e3efdf] text-primary'
                            : 'bg-red-50 text-red-800'
                      }`}
                      data-testid={`status-verification-${entry.id}`}
                    >
                      {pretty(entry.status)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {entry.sellerName} · {entry.location}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Submitted {new Date(entry.submittedAt).toLocaleDateString('en-NG', { dateStyle: 'medium' })} · Seller reference {entry.sellerId}
                  </p>
                </div>
                {entry.status === 'pending' && (
                  <div className="flex gap-2">
                    <Button
                      onClick={() => review(entry.id, 'approved')}
                      disabled={update.isPending}
                      className="bg-primary px-4 py-2.5 text-xs text-primary-foreground"
                      data-testid={`button-approve-verification-${entry.id}`}
                    >
                      <Check size={15} />
                      Approve
                    </Button>
                    <Button
                      onClick={() => review(entry.id, 'rejected')}
                      disabled={update.isPending}
                      className="border border-border bg-background px-4 py-2.5 text-xs text-foreground"
                      data-testid={`button-reject-verification-${entry.id}`}
                    >
                      Reject
                    </Button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export function AdminDisputesPage() {
  const disputes = useListAdminDisputes(undefined, {
    query: { queryKey: getListAdminDisputesQueryKey(), retry: false },
  });
  const update = useUpdateOrderDispute();
  const client = useQueryClient();
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [statuses, setStatuses] = useState<Record<number, 'reviewing' | 'resolved' | 'rejected'>>({});

  const save = (id: number, fallback: 'reviewing' | 'resolved' | 'rejected') =>
    update.mutate(
      { id, data: { status: statuses[id] || fallback, resolutionNote: notes[id] || '' } },
      {
        onSuccess: () => {
          client.invalidateQueries({ queryKey: getListAdminDisputesQueryKey() });
          client.invalidateQueries({ queryKey: getGetAdminDashboardQueryKey() });
          client.invalidateQueries({ queryKey: getListBuyerDisputesQueryKey() });
        },
      },
    );

  return (
    <main className="shell page-enter py-9 md:py-12">
      <PageTitle
        eyebrow="Platform operations"
        title="Order dispute desk"
        description="Review buyer reports and record the platform decision."
        action={
          <Link
            href="/admin"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-5 py-3 text-sm font-bold text-primary"
          >
            <ArrowLeft size={16} />
            Admin overview
          </Link>
        }
      />
      {disputes.isLoading ? (
        <Skeleton className="h-40" />
      ) : disputes.isError ? (
        <Notice>
          Sign in with an admin account to review disputes.{' '}
          <Link href="/sign-in" className="font-bold underline">Sign in</Link>
        </Notice>
      ) : !disputes.data?.length ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-9 text-center text-sm text-muted-foreground">
          No disputes have been opened.
        </div>
      ) : (
        <div className="space-y-4">
          {disputes.data.map((dispute) => {
            const terminal = dispute.status === 'resolved' || dispute.status === 'rejected';
            const fallback = dispute.status === 'open' ? 'reviewing' : 'resolved';
            return (
              <article
                key={dispute.id}
                className="rounded-2xl border border-border bg-card p-5"
                data-testid={`card-admin-dispute-${dispute.id}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      {dispute.orderNumber} · {dispute.sellerName}
                    </p>
                    <h2 className="serif mt-1 text-2xl">{pretty(dispute.reason)}</h2>
                  </div>
                  <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold">
                    {pretty(dispute.status)}
                  </span>
                </div>
                <p className="mt-3 text-sm">{dispute.details}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Buyer: {dispute.buyerName} · Opened{' '}
                  {new Date(dispute.createdAt).toLocaleDateString('en-NG', { dateStyle: 'medium' })}
                </p>
                {dispute.resolutionNote && (
                  <p className="mt-3 rounded-xl bg-secondary/40 p-3 text-sm">
                    Decision note: {dispute.resolutionNote}
                  </p>
                )}
                {!terminal && (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      save(dispute.id, fallback);
                    }}
                    className="mt-4 grid gap-3 sm:grid-cols-[190px_1fr_auto] sm:items-end"
                  >
                    <label className="block">
                      <span className="mb-2 block text-sm font-bold">Next status</span>
                      <select
                        value={statuses[dispute.id] || fallback}
                        onChange={(event) =>
                          setStatuses((current) => ({
                            ...current,
                            [dispute.id]: event.target.value as typeof fallback,
                          }))
                        }
                        className="h-12 w-full rounded-xl border border-input bg-background px-3"
                        data-testid={`select-dispute-status-${dispute.id}`}
                      >
                        {dispute.status === 'open' ? (
                          <option value="reviewing">Reviewing</option>
                        ) : (
                          <>
                            <option value="resolved">Resolved</option>
                            <option value="rejected">Rejected</option>
                          </>
                        )}
                      </select>
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-sm font-bold">Resolution note</span>
                      <textarea
                        required={statuses[dispute.id] !== 'reviewing' && fallback !== 'reviewing'}
                        rows={2}
                        maxLength={2000}
                        value={notes[dispute.id] ?? dispute.resolutionNote}
                        onChange={(event) =>
                          setNotes((current) => ({ ...current, [dispute.id]: event.target.value }))
                        }
                        className="w-full rounded-xl border border-input bg-background px-3 py-2"
                        data-testid={`input-dispute-resolution-${dispute.id}`}
                      />
                    </label>
                    <Button
                      type="submit"
                      disabled={update.isPending}
                      className="h-12 bg-primary px-4 text-xs text-primary-foreground"
                      data-testid={`button-save-dispute-${dispute.id}`}
                    >
                      Save decision
                    </Button>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
      {update.isError && (
        <div className="mt-4">
          <Notice>We couldn&apos;t save that dispute decision.</Notice>
        </div>
      )}
    </main>
  );
}
