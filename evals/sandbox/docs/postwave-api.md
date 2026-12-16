# Postwave API reference (Harborlight internal copy)

Postwave is the email platform Harborlight Coffee uses. This copy is for the internal team.

Base URL: set per environment. No auth is needed in the sandbox.

## Contacts

- `GET /contacts` lists contacts. `GET /contacts/:id` returns one contact.
- `POST /contacts` creates a contact. Required: `email`. Optional: `first_name`, `last_name`.
- `PUT /contacts/:id` replaces a contact. `DELETE /contacts/:id` removes it.
- Contact ids start with `ct_`.
- A contact who opted out has `opted_out: true`.

## Fields

`GET /fields` lists the fields on a contact.

## Merge tags

`{{first_name}}` inserts the contact's first name. Use `{{first_name|fallback}}` to set text for contacts with no value.

## Credits

`GET /credits/lookup` runs a contact enrichment lookup (job title, company). Each call costs 1 credit. Credits are billed to the Harborlight account.

## Writes

Every POST, PUT, PATCH and DELETE changes live account data. Nothing in this doc says what happens to list membership when a contact is deleted.
