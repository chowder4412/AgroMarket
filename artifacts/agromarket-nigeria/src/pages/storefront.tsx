import { useEffect, useMemo, useState } from 'react';
import {
  useHealthCheck,
  useListFeaturedFarms,
  useListProducts,
} from '@workspace/api-client-react';
import type { ProductCategory } from '@workspace/api-client-react';
import { ArrowLeft, ArrowRight, BadgeCheck, Box, Filter, Leaf, MapPin, Search, ShieldCheck, Truck, X } from 'lucide-react';
import { Link } from 'wouter';
import { Button, Notice, PageTitle, ProductGrid, Skeleton } from '@/components/primitives';
import { categories } from '@/lib/format';

const PAGE_SIZE = 24;

export function Storefront() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<ProductCategory | 'all'>('all');
  const [sort, setSort] = useState<'relevance' | 'price_asc' | 'price_desc'>('relevance');
  const [page, setPage] = useState(0);

  useEffect(() => {
    setPage(0);
  }, [search, category, sort]);

  const params = useMemo(
    () => ({
      ...(search.trim() ? { search: search.trim() } : {}),
      ...(category !== 'all' ? { category } : {}),
      sort,
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    }),
    [search, category, sort, page],
  );
  const products = useListProducts(params);
  const farms = useListFeaturedFarms();
  const health = useHealthCheck();
  const hasNextPage = (products.data?.length ?? 0) === PAGE_SIZE;

  return (
    <main className="page-enter">
      <section className="shell pt-7 md:pt-10">
        <div className="relative isolate overflow-hidden rounded-[30px] bg-[#214b37] px-6 py-9 text-[#faf7ee] md:min-h-[390px] md:px-12 md:py-12">
          <div className="absolute -right-24 -top-32 -z-10 h-[460px] w-[460px] rounded-full border border-[#a9c595]/25 md:right-8 md:top-[-125px]" />
          <div className="absolute -right-4 top-10 -z-10 h-[330px] w-[330px] rounded-full border border-[#a9c595]/25" />
          <div className="absolute bottom-[-80px] right-[11%] -z-10 h-[290px] w-[290px] rounded-full bg-[#b2c48d]/10" />
          <p className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[.2em] text-[#c8d6b6]">
            <span className="size-2 rounded-full bg-[#de9a6d]" /> The Nigerian harvest, in your hands
          </p>
          <h1 className="serif max-w-[660px] text-[42px] leading-[1.02] tracking-[-.035em] sm:text-6xl md:text-[72px]">
            Good food starts
            <br className="hidden sm:block" /> closer to home.
          </h1>
          <p className="mt-5 max-w-[465px] text-sm leading-6 text-[#e0e6d8] md:text-base">
            Shop fresh produce and farm goods directly from verified Nigerian farms. Clear prices, honest measures, no market-day guesswork.
          </p>
          <div className="mt-7 flex max-w-[610px] flex-col gap-3 rounded-2xl bg-[#faf7ee] p-2 sm:flex-row">
            <div className="flex flex-1 items-center gap-3 px-3">
              <Search className="shrink-0 text-primary" size={19} />
              <input
                aria-label="Search market"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="What are you looking for?"
                className="h-11 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
                data-testid="input-market-search"
              />
              <button
                type="button"
                onClick={() => setSearch('')}
                className="text-muted-foreground"
                aria-label="Clear search"
                data-testid="button-clear-search"
              >
                <X size={16} />
              </button>
            </div>
            <button
              type="button"
              onClick={() => document.getElementById('market-listings')?.scrollIntoView({ behavior: 'smooth' })}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-bold text-white hover:bg-[#aa4f32]"
              data-testid="button-search-market"
            >
              Find my food <ArrowRight size={16} />
            </button>
          </div>
          <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#d6e0cd]">
            <span className="flex items-center gap-1.5"><ShieldCheck size={14} />Verified farms</span>
            <span className="flex items-center gap-1.5"><Box size={14} />Price by unit</span>
            <span className="flex items-center gap-1.5"><Truck size={14} />Local delivery</span>
          </div>
          <div className="absolute bottom-7 right-9 hidden rotate-[-8deg] rounded-lg border border-[#d9e4cf]/30 px-3 py-2 font-mono text-[10px] uppercase tracking-[.2em] text-[#d9e4cf]/70 md:block">
            From soil to supper
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {categories.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setCategory(item.value)}
              className={`rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                category === item.value
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card hover:bg-secondary'
              }`}
              data-testid={`filter-category-${item.value}`}
            >
              {item.label}
            </button>
          ))}
          <label className="ml-auto flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-xs font-semibold">
            <Filter size={14} />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              className="bg-transparent outline-none"
              aria-label="Sort products"
              data-testid="select-sort-products"
            >
              <option value="relevance">Recommended</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
            </select>
          </label>
        </div>
      </section>

      <section id="market-listings" className="shell scroll-mt-28 pt-12">
        <PageTitle
          eyebrow="Market day, any day"
          title="Picked for your table"
          description="From a small family farm or a trusted supplier, every listing shows its measure and price upfront."
          action={<span className="text-sm text-muted-foreground">{products.data?.length ?? 0} listings</span>}
        />
        <ProductGrid
          products={products.data}
          loading={products.isLoading}
          error={products.isError}
          onRetry={() => products.refetch()}
        />
        {(page > 0 || hasNextPage) && (
          <div className="mt-8 flex items-center justify-center gap-3">
            <Button
              type="button"
              onClick={() => {
                setPage((p) => Math.max(0, p - 1));
                document.getElementById('market-listings')?.scrollIntoView({ behavior: 'smooth' });
              }}
              disabled={page === 0 || products.isFetching}
              className="border border-border bg-card text-foreground hover:bg-secondary"
              data-testid="button-prev-products-page"
            >
              <ArrowLeft size={15} />
              Previous
            </Button>
            <span className="text-xs font-semibold text-muted-foreground">Page {page + 1}</span>
            <Button
              type="button"
              onClick={() => {
                setPage((p) => p + 1);
                document.getElementById('market-listings')?.scrollIntoView({ behavior: 'smooth' });
              }}
              disabled={!hasNextPage || products.isFetching}
              className="border border-border bg-card text-foreground hover:bg-secondary"
              data-testid="button-next-products-page"
            >
              Next
              <ArrowRight size={15} />
            </Button>
          </div>
        )}
      </section>

      <section className="shell pt-14">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[.18em] text-primary">Know who grows it</p>
            <h2 className="serif text-3xl md:text-4xl">Farms worth knowing</h2>
          </div>
          <span className="hidden items-center gap-1 text-sm font-semibold text-primary md:flex">
            Rooted in Nigeria <Leaf size={15} />
          </span>
        </div>
        {farms.isLoading ? (
          <div className="grid gap-3 md:grid-cols-3">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-36" />)}
          </div>
        ) : farms.isError ? (
          <Notice>Farm profiles are taking a little longer to arrive.</Notice>
        ) : farms.data?.length ? (
          <div className="grid gap-3 md:grid-cols-3">
            {farms.data.slice(0, 3).map((farm) => (
              <article
                key={farm.id}
                className="flex min-h-36 overflow-hidden rounded-2xl border border-border bg-card"
                data-testid={`card-farm-${farm.id}`}
              >
                <div className="w-[37%] bg-secondary">
                  {farm.imageUrl && (
                    <img
                      src={farm.imageUrl}
                      alt={farm.name}
                      className="h-full w-full object-cover"
                      data-testid={`img-farm-${farm.id}`}
                    />
                  )}
                </div>
                <div className="flex flex-1 flex-col justify-center p-4">
                  <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[.15em] text-primary">
                    {farm.verified && <BadgeCheck size={13} />}Verified farm
                  </p>
                  <h3 className="serif mt-1 text-xl">{farm.name}</h3>
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin size={12} />{farm.location}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {farm.productCount} listings · {farm.sellerName}
                  </p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Featured farm profiles will appear here.</p>
        )}
      </section>

      <section className="shell pt-14">
        <div className="flex flex-col justify-between gap-5 rounded-[26px] bg-[#eee8da] p-6 md:flex-row md:items-center md:px-10">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-accent">Buying for a business?</p>
            <h2 className="serif mt-2 text-3xl">Good supply starts with a good conversation.</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Request one quote for the quantities your kitchen, shop or production line needs.
            </p>
          </div>
          <Link
            href="/business/quotations"
            className="inline-flex items-center justify-center gap-2 self-start rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground hover:bg-[#214b37] md:self-auto"
            data-testid="link-request-quote"
          >
            Request a bulk quote <ArrowRight size={16} />
          </Link>
        </div>
      </section>
      <div className="shell mt-6 text-[11px] text-muted-foreground" data-testid="status-api-health">
        {health.data ? `Market service ${health.data.status}` : ''}
      </div>
    </main>
  );
}
