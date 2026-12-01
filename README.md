# OSINT Fielddesk

A single public search field with source-linked Wikipedia, Crossref and Wikidata results.
It distinguishes a source error from an empty search and shows when the check ran.

Serve the contents of dist as the web root. For local development:

```sh
python -m http.server 8000 --directory dist
```

Public queries go to Wikipedia, Crossref and Wikidata. In Business name | +number mode, only the business name is sent to Wikidata. The browser compares the number locally against declared business contact statements. Social links come from declared Wikidata fields and are not independently verified. The app rejects common
personal identifiers and strips credentials, paths and parameters from
website URLs before searching.

A supplied GitHub profile URL is checked against GitHub's public user API.
The report shows only fields published on the selected profile. Other supported
social URLs are displayed as supplied sources with metadata marked unavailable.
