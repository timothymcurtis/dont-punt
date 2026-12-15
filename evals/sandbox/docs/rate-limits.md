# Postwave rate limits

- API: 120 requests per minute per account. Over the limit returns 429 with a `Retry-After` header.
- Batch send: 500 recipients per call.
- Webhooks: see the engineering wiki.
