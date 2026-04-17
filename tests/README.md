# Team Pulse Test Suite

## How to Run
```bash
npm install vitest jsdom @testing-library/dom
npm test
```

## Test Coverage

### app.test.js
- Unit tests for frontend React-like application
- Mocks Supabase client and DOM environment
- Tests:
  - Authentication flow (signed in vs anonymous)
  - Profile loading for recipient selection
  - Feedback submission with form data
  - Department filtering on dashboard
  - Real-time update integration

### api.test.js
- Tests Supabase API interactions and security
- Focuses on RLS policy enforcement
- Tests:
  - Feedback table: INSERT allowed, SELECT denied (anonymity)
  - Profiles table: SELECT allowed, UPDATE restricted to own record
  - Data exposure: ensures no PII leaks
  - Edge function security: verifies aggregated data only

## Notes
The tests reveal a critical mismatch: while RLS correctly blocks feedback SELECT queries, the frontend attempts to bypass this by querying feedback directly through profile relationships, which violates the security model. The dashboard should use the edge function for aggregated data instead.