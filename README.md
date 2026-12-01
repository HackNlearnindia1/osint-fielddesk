# OSINT Fielddesk

A mobile-friendly web workspace for individual investigations. Each check records its basis or source and can be added to a browser-local case, then exported as JSON with optional redaction of explicitly marked fields.

## Run

Serve the static files with any web server. To run on a computer:

```sh
python -m http.server 8000 --directory dist
```

Open http://localhost:8000. Use HTTPS when hosting outside localhost to enable the browser's SHA-256 API. Publish the contents of dist as the web root.

## Coverage

- Phone numbering format, region and line type use the bundled libphonenumber metadata. These fields describe numbering plans.
- Link Inspection parses the URL without navigating to it or assessing its reputation.
- Domain DNS requests A, AAAA, MX and TXT records from Google Public DNS. Failed and empty answers are reported separately.
- Email Headers summarizes authentication claims pasted by the user. It does not independently authenticate a message.
- Photo Privacy reads supported EXIF fields in the browser. File Fingerprint computes SHA-256 in the browser.
- Business Sources records source URLs supplied by the user as unverified.
- Exam Question Search opens a public web search for text supplied by the user. It does not submit document files or certify matches.

Case records stay in the current browser profile. The export redacts values marked private by the applicable check. Review the output before sharing, especially user-provided URLs. Wi-Fi and Bluetooth diagnostics require a later Android app.

Business Lookup searches Wikidata for public records with a listed headquarters.
The optional city matches a headquarters label or alias. Similar names are shown
as selectable candidates, and only the chosen record is used for the report.
The search is limited to Wikidata coverage and does not identify private people.
