import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useServices } from './context';

/** TanStack Query; its copy on the disk is read before the first render (main.tsx). */
export function QueryProvider(props: { children: ReactNode }) {
  return (
    <QueryClientProvider client={useServices().queryClient}>
      {props.children}
    </QueryClientProvider>
  );
}
