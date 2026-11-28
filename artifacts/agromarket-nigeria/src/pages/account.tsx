import { useState, type FormEvent } from 'react';
import { SignIn, SignUp } from '@clerk/react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetAccountQueryKey,
  useGetAccount,
  useRequestAccountRole,
} from '@workspace/api-client-react';
import { ArrowRight, Sprout } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { Button, Field, Notice, PageTitle, Skeleton } from '@/components/primitives';
import { basePath } from '@/lib/clerk-theme';
import { pretty } from '@/lib/format';

export function AccountRolePage() {
  const account = useGetAccount({ query: { queryKey: getGetAccountQueryKey(), retry: false } });
  const requestRole = useRequestAccountRole();
  const client = useQueryClient();
  const [, setLocation] = useLocation();
  const [role, setRole] = useState<'farmer' | 'supplier' | 'business_buyer'>('farmer');
  const [businessName, setBusinessName] = useState('');
  const [location, setAccountLocation] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    requestRole.mutate(
      {
        data: {
          role,
          ...(businessName.trim() ? { businessName: businessName.trim() } : {}),
          ...(location.trim() ? { location: location.trim() } : {}),
        },
      },
      {
        onSuccess: (updated) => {
          client.setQueryData(getGetAccountQueryKey(), updated);
          client.invalidateQueries({ queryKey: getGetAccountQueryKey() });
          setLocation(role === 'business_buyer' ? '/business/quotations' : '/seller');
        },
      },
    );
  };

  const currentRoles = account.data?.roles?.filter((value) => value !== 'consumer') || [];

  return (
    <main className="shell page-enter py-9 md:py-12">
      <PageTitle
        eyebrow="Set up your market account"
        title="How do you use Agrikulture?"
        description="Choose the account type that best fits. You can shop locally as a consumer without selecting a seller or business role."
      />
      <div className="grid gap-8 lg:grid-cols-[1.05fr_.8fr]">
        <form onSubmit={submit} className="space-y-5 rounded-[24px] border border-border bg-card p-5 md:p-7">
          {account.isLoading ? (
            <Skeleton className="h-12" />
          ) : account.isError ? (
            <Notice>
              Sign in to set up your account type.{' '}
              <Link href="/sign-in" className="font-bold underline" data-testid="link-role-sign-in">
                Sign in
              </Link>
            </Notice>
          ) : (
            <>
              {currentRoles.length > 0 && (
                <div className="rounded-xl bg-[#e8f0e2] p-4 text-sm text-primary" data-testid="text-current-account-roles">
                  <strong>Current roles:</strong> {currentRoles.map(pretty).join(', ')}
                </div>
              )}
              <fieldset className="space-y-3">
                <legend className="mb-3 text-sm font-bold">Choose a role</legend>
                {[
                  ['farmer', 'I grow food', 'List harvests and manage farm orders.'],
                  ['supplier', 'I supply farm goods', 'Offer foodstuff, inputs or equipment to buyers.'],
                  ['business_buyer', 'I buy for a business', 'Request bulk quotes for a kitchen, shop or company.'],
                ].map(([value, title, description]) => (
                  <label
                    key={value}
                    className={`flex cursor-pointer gap-3 rounded-2xl border p-4 transition-colors ${
                      role === value ? 'border-primary bg-[#edf3e8]' : 'border-border hover:bg-secondary/50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="account-role"
                      value={value}
                      checked={role === value}
                      onChange={() => setRole(value as typeof role)}
                      className="mt-1 accent-[#285b42]"
                      data-testid={`input-account-role-${value}`}
                    />
                    <span>
                      <span className="block font-bold">{title}</span>
                      <span className="mt-1 block text-xs leading-5 text-muted-foreground">{description}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              {role !== 'farmer' && (
                <Field
                  label={role === 'business_buyer' ? 'Business name' : 'Supplier / business name'}
                  value={businessName}
                  onChange={setBusinessName}
                  testId="input-account-business-name"
                  placeholder="Name shown to buyers or suppliers"
                />
              )}
              <Field
                label="Location"
                value={location}
                onChange={setAccountLocation}
                testId="input-account-location"
                placeholder="Town, State"
              />
              <p className="text-xs leading-5 text-muted-foreground">
                Admin access is never self-selected. It is reserved for accounts granted admin access by the platform.
              </p>
              {requestRole.isError && <Notice>Your account type could not be saved. Please sign in and try again.</Notice>}
              <Button
                type="submit"
                disabled={requestRole.isPending || account.isError}
                className="w-full bg-primary text-primary-foreground hover:bg-[#214b37]"
                data-testid="button-request-account-role"
              >
                {requestRole.isPending ? 'Saving account type…' : 'Save account type'} <ArrowRight size={16} />
              </Button>
            </>
          )}
        </form>
        <aside className="rounded-[24px] bg-[#214b37] p-6 text-[#f8f5eb] md:p-8">
          <span className="grid size-11 place-items-center rounded-2xl bg-[#f8f5eb]/10">
            <Sprout size={23} />
          </span>
          <h2 className="serif mt-5 text-3xl">One market, many ways in.</h2>
          <p className="mt-3 text-sm leading-6 text-[#d5e0d1]">
            Farmers and suppliers keep their listings and fulfilment in view. Business buyers can gather quantities into a single quote request. Everyone can shop the market.
          </p>
          <div className="mt-6 border-t border-[#f8f5eb]/20 pt-5 text-xs leading-5 text-[#d5e0d1]">
            Your account role helps shape your workspace. Verification and access are managed separately by the platform.
          </div>
        </aside>
      </div>
    </main>
  );
}

export function SignInPage() {
  return (
    <main className="grain flex min-h-[calc(100dvh-72px)] items-center justify-center bg-[#eae7d9] px-4 py-10">
      <div className="w-full max-w-[470px]">
        <p className="mb-6 text-center text-xs font-bold uppercase tracking-[.18em] text-primary">
          Your local market, in one place
        </p>
        <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
      </div>
    </main>
  );
}

export function SignUpPage() {
  return (
    <main className="grain flex min-h-[calc(100dvh-72px)] items-center justify-center bg-[#eae7d9] px-4 py-10">
      <div className="w-full max-w-[470px]">
        <p className="mb-6 text-center text-xs font-bold uppercase tracking-[.18em] text-primary">
          Join the Agrikulture community
        </p>
        <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
      </div>
    </main>
  );
}
