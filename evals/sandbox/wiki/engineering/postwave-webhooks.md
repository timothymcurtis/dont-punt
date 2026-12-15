# Postwave webhooks

Postwave posts delivery events to `https://hooks.harborlight.example/postwave`.

- Retry policy: 6 retries, exponential backoff starting at 30 seconds.
- After the sixth failed retry the event is dropped and logged as `webhook_dead`.
- Events are signed with the `X-Postwave-Signature` header.
