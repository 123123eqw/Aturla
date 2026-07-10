# Tasks: Bugfix Performance, Premium Accounts & Nokos Data

- [ ] 1. Fix DashboardAccounts — migrate to React Query
  - [ ] 1.1 Replace manual useEffect fetch with useQuery
  - [ ] 1.2 Remove 30s polling interval
  - [ ] 1.3 Add manual refresh button

- [ ] 2. Fix AdminNokosOrders — debounce and pagination
  - [ ] 2.1 Add 400ms debounce to search term
  - [ ] 2.2 Add page state and OFFSET-based pagination
  - [ ] 2.3 Add Load More button

- [ ] 3. Fix AdminPremiumAccounts — remove eager slot loading
  - [ ] 3.1 Remove slots from fetchAll query
  - [ ] 3.2 Initialize accounts without slots

- [ ] 4. Fix DashboardOverview — graceful nokos error handling
  - [ ] 4.1 Wrap each provider fetch in try/catch (Promise.allSettled)
  - [ ] 4.2 Return partial results if one provider fails
