'use client';

import * as Toast from '@radix-ui/react-toast';
import { createContext, useContext, useState, useCallback } from 'react';
import { cn } from '@/utils/cn';

interface ToastItem { id: string; title?: string; description: string; variant?: 'default' | 'success' | 'error'; }

const ToastContext = createContext<{ toast: (opts: Omit<ToastItem, 'id'>) => void }>({ toast: () => {} });

export function useToast() { return useContext(ToastContext); }

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toast = useCallback((opts: Omit<ToastItem, 'id'>) => {
    const id = crypto.randomUUID();
    setToasts(t => [...t, { ...opts, id }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4000);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      <Toast.Provider swipeDirection="right">
        {children}
        {toasts.map(t => (
          <Toast.Root key={t.id} open className={cn(
            'fixed bottom-5 right-5 z-[9999] flex items-start gap-3 rounded-xl border p-4 shadow-2xl w-80 animate-fade-in',
            t.variant === 'error' ? 'bg-[#1a0508] border-red-500/30' :
            t.variant === 'success' ? 'bg-[#051a10] border-green-500/30' :
            'bg-[rgb(var(--surface))] border-[rgb(var(--border))]'
          )}>
            <div className="flex-1">
              {t.title && <Toast.Title className="text-sm font-semibold mb-0.5">{t.title}</Toast.Title>}
              <Toast.Description className="text-sm text-[rgb(var(--text2))]">{t.description}</Toast.Description>
            </div>
            <Toast.Close className="text-[rgb(var(--text3))] hover:text-[rgb(var(--text))] text-lg leading-none">×</Toast.Close>
          </Toast.Root>
        ))}
        <Toast.Viewport />
      </Toast.Provider>
    </ToastContext.Provider>
  );
}
