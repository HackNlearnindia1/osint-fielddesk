# OSINT Fielddesk

A mobile-friendly web workspace for individual investigations. Each check records its basis or source and can be added to a browser-local case, then exported as JSON with optional redaction of explicitly marked fields.

## Run

Serve the static files with any web server. To run on a computer:

```sh
python -m http.server 8000 --directory dist
```

Open http://localhost:8000. Use HTTPS when hosting outside localhost to enable the browser's SHA-256 API. Publish the contents of dist as the web root.

## Coverage

- Public Search returns live Wikipedia articles and Crossref publications. Optional TXT/Markdown preview is local; only text the user chooses and submits is sent to the sources.

- Name Lookup finds public business records on Wikidata by business name and optional headquarters city.
- Phone Check describes numbering format and region using bundled metadata.
- Photo Privacy reads supported EXIF fields on-device.
- Profile Link converts a supplied Facebook ID, handle, or URL into a source link marked unverified.

Case records stay in the current browser profile. Exports can hide marked private values and links.
