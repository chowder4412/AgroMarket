import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';

export const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
export const apiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim() || null;
export const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
export const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

export function stripBase(path: string) {
  return basePath && path.startsWith(basePath) ? path.slice(basePath.length) || '/' : path;
}

export const clerkAppearance = {
  theme: shadcn,
  cssLayerName: 'clerk',
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: '#285b42',
    colorForeground: '#20372c',
    colorMutedForeground: '#66766b',
    colorDanger: '#a84335',
    colorBackground: '#fbf8f0',
    colorInput: '#f5f0e6',
    colorInputForeground: '#20372c',
    colorNeutral: '#d9d2c3',
    fontFamily: 'DM Sans',
    borderRadius: '0.75rem',
  },
  elements: {
    rootBox: 'w-full flex justify-center',
    cardBox: 'bg-[#fbf8f0] rounded-2xl w-[440px] max-w-full overflow-hidden shadow-xl',
    card: '!shadow-none !border-0 !bg-transparent !rounded-none',
    footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: 'text-[#20372c] font-semibold',
    headerSubtitle: 'text-[#66766b]',
    socialButtonsBlockButtonText: 'text-[#20372c]',
    formFieldLabel: 'text-[#20372c]',
    footerActionLink: 'text-[#285b42] font-semibold',
    footerActionText: 'text-[#66766b]',
    dividerText: 'text-[#66766b]',
    identityPreviewEditButton: 'text-[#285b42]',
    formFieldSuccessText: 'text-[#285b42]',
    alertText: 'text-[#20372c]',
    logoBox: 'mb-2',
    logoImage: 'h-10',
    socialButtonsBlockButton: 'border-[#d9d2c3] bg-[#f5f0e6] hover:bg-[#eee8dc]',
    formButtonPrimary: 'bg-[#285b42] hover:bg-[#1f4b36] text-[#fbf8f0]',
    formFieldInput: 'bg-[#f5f0e6] border-[#d9d2c3] text-[#20372c]',
    footerAction: 'text-[#66766b]',
    dividerLine: 'bg-[#d9d2c3]',
    alert: 'bg-[#f5f0e6]',
    otpCodeFieldInput: 'bg-[#f5f0e6] border-[#d9d2c3]',
    formFieldRow: 'text-[#20372c]',
    main: 'text-[#20372c]',
  },
};
