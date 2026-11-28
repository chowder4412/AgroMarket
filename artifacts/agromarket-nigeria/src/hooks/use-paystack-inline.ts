import { useEffect, useState } from 'react';

export type PaystackInlineCallbacks = {
  onSuccess: (transaction: { reference: string }) => void;
  onCancel: () => void;
  onError: (error: { message?: string }) => void;
};

declare global {
  interface Window {
    PaystackPop?: new () => {
      resumeTransaction: (accessCode: string, callbacks: PaystackInlineCallbacks) => void;
    };
  }
}

export function usePaystackInline() {
  const [ready, setReady] = useState(() => typeof window !== 'undefined' && !!window.PaystackPop);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (window.PaystackPop) {
      setReady(true);
      return;
    }
    let script = document.querySelector<HTMLScriptElement>('script[data-paystack-inline]');
    const shouldAppend = !script;
    const onLoad = () => setReady(!!window.PaystackPop);
    const onError = () => setFailed(true);
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://js.paystack.co/v2/inline.js';
      script.async = true;
      script.dataset.paystackInline = 'true';
    }
    script.addEventListener('load', onLoad);
    script.addEventListener('error', onError);
    if (shouldAppend) document.head.appendChild(script);
    return () => {
      script?.removeEventListener('load', onLoad);
      script?.removeEventListener('error', onError);
    };
  }, []);

  return { ready, failed };
}
