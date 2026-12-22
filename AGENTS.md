# Run

- `npm run demo`: serves the repository, open `http://localhost:8080/demo/`.
- There is no build and no test suite. Prove a change by turning pages in the demo: drag, corner hover, click, keyboard, zoom, and a 390px wide window.

# Rules

- Code is in Brazilian Portuguese: identifiers, files, CSS classes, attributes, comments, commits. No accents in identifiers. Only README, AGENTS.md and the GitHub About are in English.
- Zero dependencies and no build step. The component stays in two files, `src/folhear.js` and `src/folhear.css`.
- Attributes, methods, the `virar` event, `--folhear-*` and `::part` names are public API. Renaming one breaks other people's sites.
- Every option goes in both READMEs. New text on screen goes in `TEXTOS`, in `pt` and `en`.
- The version lives in `package.json` and in the first line of `src/folhear.js`. Change both.
- No inline CSS in HTML. The script only sets what changes per frame (transform, clip-path, sizes).
- Avoid comments. Only when code does not describe; why, not how.
- MIT license. Never paste code from turn.js (non-commercial license) or from other flipbook libraries.
- Commits in Portuguese, lowercase conventional (`feat: ...`), then `- <file>: <what changed>`. No co-author line.

# Footguns

- The fold is always computed with the sheet on the right of the spine. Turning back in a two page view mirrors the result (`espelhada`); on a single page it plays the forward fold in reverse (`desvirando`).
- `prenderNaLombada` must run before `calcularDobra`, otherwise the crease crosses the spine and the sheet tears off the book.
- `.livro` has zero width and sits on the spine. Pointer positions are relative to it, so they stay right while the book slides.
- Pages are the user's own nodes, placed with `slot.assign`. Never move, clone or restyle them.
- The corner does not lift over links and buttons. Without that check the fold covers the link before the click.
- `.papel` holds the `clip-path` and `.pagina` the `drop-shadow`. On the same element the clip would cut the shadow.
