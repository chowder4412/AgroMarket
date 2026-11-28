import { ArrowLeft, Sprout } from 'lucide-react';
import { Link } from 'wouter';

export default function NotFound() {
  return (
    <main className="shell page-enter flex min-h-[60vh] items-center justify-center py-14">
      <section className="max-w-md rounded-[28px] border border-border bg-card p-8 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
          <Sprout size={26} />
        </span>
        <p className="mt-5 text-xs font-bold uppercase tracking-[.18em] text-primary">
          404 · Page not found
        </p>
        <h1 className="serif mt-2 text-3xl leading-tight">
          We couldn&apos;t find that page.
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          The listing or page you&apos;re looking for may have moved or no longer exists.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground hover:bg-[#214b37]"
          data-testid="link-not-found-home"
        >
          <ArrowLeft size={16} />
          Back to market
        </Link>
      </section>
    </main>
  );
}
