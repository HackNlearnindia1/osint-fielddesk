# OSINT Fielddesk

A single public search field with source-linked Wikipedia and Crossref results.
It distinguishes a source error from an empty search and shows when the check ran.

Serve the contents of dist as the web root. For local development:

```sh
python -m http.server 8000 --directory dist
```

The search query is sent to Wikipedia and Crossref. The app rejects common
personal identifiers and strips credentials, paths and parameters from
website URLs before searching.
