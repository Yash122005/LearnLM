import { QueryClient } from "@tanstack/react-query";

/**
 * Single shared TanStack Query client for the entire LearnLM app.
 * Configured with conservative defaults suited for authenticated CRUD data.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Keep fetched data fresh for 1 minute before background refetching.
      staleTime: 60 * 1000,
      // Retain inactive cache entries for 5 minutes for instant back-navigation.
      gcTime: 5 * 60 * 1000,
      // Avoid noisy automatic refetches whenever the user switches browser tabs.
      refetchOnWindowFocus: false,
      // Retry transient failures once by default (individual hooks may refine this).
      retry: 1,
    },
    mutations: {
      // Never auto-retry mutations to prevent duplicate creates/updates.
      retry: 0,
    },
  },
});
