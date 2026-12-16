import { QueryClientProvider } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import type { ReactNode } from 'react';
import { useServices } from './context';

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** TanStack Query; TMDB answers are kept in IndexedDB for a week when a persister exists. */
export function QueryProvider(props: { children: ReactNode }) {
  const { queryClient, persister } = useServices();
  if (!persister) {
    return (
      <QueryClientProvider client={queryClient}>
        {props.children}
      </QueryClientProvider>
    );
  }
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister, maxAge: WEEK, buster: 'v1' }}
    >
      {props.children}
    </PersistQueryClientProvider>
  );
}
