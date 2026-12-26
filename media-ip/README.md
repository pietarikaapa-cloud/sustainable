# AI rights workbench

A classroom page on generative AI and intellectual property. Students describe something they made with an AI tool, and a board compares how UK, EU and US rules would probably treat it.

It is a static page with no accounts, cookies, analytics or external files. A content security policy in `index.html` blocks outgoing requests, so work entered by students stays in their browser tab.

- `rules.js` holds all the legal content: rules, sources, example cases and the "still moving" list. This is the file to edit when the law changes, along with the `CHECKED` date at the top and the matching date in `index.html`.
- `app.js` draws the board and builds the report.

To run it, open `index.html` in a browser, or serve the folder with any static host such as GitHub Pages.

The positions were compiled on 26 December 2026, partly from law firm commentary. They should be checked against the linked primary sources before teaching.
