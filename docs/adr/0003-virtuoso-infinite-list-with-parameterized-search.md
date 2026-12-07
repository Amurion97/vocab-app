---
status: accepted
---

# Virtuoso window-scroll virtualization and parameterized search query coordination

We are adopting `react-virtuoso` window-scroll virtualization for the saved **Word** list and parameterizing TanStack Query keys to support debounced English and Vietnamese search filtering, while maintaining the instant-mutation guarantees established in ADR-0001.

## Why

1. **DOM Node Accumulation**: The previous implementation rendered all fetched **Words** simultaneously via `words.map(...)` with an `IntersectionObserver` sentinel. Each `WordCard` mounts interactive elements (editing forms, dialogs, transitions, pronunciation audio buttons). As the vocabulary grows, retaining hundreds of cards in the DOM balloons memory usage and degrades layout recalculation performance.
2. **Missing Search Capability**: Students need to quickly locate saved **Words** by English spelling or Vietnamese translation without scrolling through dozens of pages.
3. **Query Key Parameterization**: Introducing search parameters into TanStack Query keys (`wordKeys.list(query)`) creates multiple active list caches. Mutations (create, update, delete) must coordinate across these caches without breaking cursor pagination or sacrificing 0ms optimistic updates.

## Considered options

- **CSS `content-visibility: auto`**: Skips rendering off-screen elements while keeping DOM elements mounted. Rejected because React component instances, hooks, and DOM nodes remain in memory, leading to high memory overhead on long lists.
- **Client-side in-memory search**: Loading all **Words** to filter in the browser. Rejected because it destroys the benefits of server pagination, requiring the client to load the entire database upfront.
- **Pure client multi-query mutation patching**: Evaluating search matches in JavaScript and manually injecting new **Words** across all cached queries. Rejected because prepending an 11th item into page zero desynchronizes cursor boundaries on subsequent scroll fetches, causing duplicate keys and skipped rows.
- **Container-scroll virtualization**: Confining `Virtuoso` inside a fixed-height scrollable container (`overflow-y: auto`). Rejected because it creates nested scroll traps and degrades native mobile browser address-bar collapse and scrolling mechanics.

## Implementation pattern

### 1. Window-Scroll Virtualization (`react-virtuoso`)
`InfiniteWordList` renders `<Virtuoso useWindowScroll={true} />`. Only visible cards near the viewport remain mounted in the DOM, keeping memory usage and style calculation overhead constant.

### 2. Parameterized Query Keys
Query keys are structured hierarchically:
```typescript
export const wordKeys = {
  all: ["words"] as const,
  lists: () => [...wordKeys.all, "list"] as const,
  list: (query = "") => [...wordKeys.lists(), { query: query.trim() }] as const,
}
```

### 3. Hybrid Mutation Coordination (Strategy 1)
- **Create**: Optimistically prepends into `wordKeys.list("")` at 0ms so the base list is instantly updated. If a search filter is currently active (`query !== ""`), it also invalidates active list queries so the server provides clean, authoritative cursor boundaries.
- **Update**: Patches modified **Words** across all cached list queries in memory using `queryClient.setQueriesData({ queryKey: wordKeys.lists() })`. Safe because updating translations or examples does not change row IDs or `createdAt` sort order.
- **Delete**: Drops the deleted **Word** in memory across all cached list queries, followed by `queryClient.invalidateQueries({ queryKey: wordKeys.all })` to refetch clean cursor boundaries (adhering to ADR-0001).

## Consequences

- Layout performance and scroll frame rate remain locked at 60fps even with thousands of vocabulary items.
- The search input sits pinned above the list, with debounced (300ms) case-insensitive queries querying PostgreSQL across both `english` and `vietnamese`.
- Initial page load retains zero-network hydration from SSR (`initialData: debouncedQuery ? undefined : wordsInitialData(initialPage)`).
