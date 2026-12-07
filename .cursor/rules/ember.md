# Ember

- No accounts. The log stays in localStorage on this phone. Do not add a login wall, and do not remove a server check if one is added later.
- Each person only sees their own log, because it never leaves their browser. Do not put the log in a shared database.
- The study coach is the only server call. Validate question and briefing with zod on the server (string, trimmed, 1–400 and up to 3600). Reject anything else with a short sentence. Do not save the request body. Do not log the question, the briefing, or the key.
- `XAI_API_KEY` stays in `process.env` inside the server function. Never send it to the client, never prefix it with `VITE_`.
- Cap the coach at 8 calls per IP per minute and 40 calls per IP per day. Calls are user-started only.
- Errors shown in the app are short sentences. No stacks, file paths, or tokens.
- Do not add analytics, payment amounts, or file uploads that the server stores.
