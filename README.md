# raliu

## offline preview

extract the zip and open `preview.html` in a recent browser. select **încarcă un exemplu** to see a tournament at the semifinal stage, with scores already available in the elo and history views. you can also enter your own players and run a tournament from scratch.

the demo runs without firebase and stores data under separate browser keys. its administrator actions apply locally so you can test elo editing and backup import or export.

in **istoric → meciuri**, use the red × to remove a result. deleting a result also removes elimination results that depended on it and recalculates elo in recorded match order.

## live application

the root entry is `index.html`. serve this directory as a static site to use the normal routes `/`, `/elo/`, `/history/` and `/turneu/`. for example, run `python -m http.server 8000` here and open `http://localhost:8000`.

the live app keeps the existing firebase connection, authorization, event replay, and storage keys. changes made there can sync to the live tournament. browser storage is specific to the origin, so the existing site keeps access to its browser cache when the redesign runs at the same origin. use `preview.html` to test with separate data.

deploy the bundled `firestore.rules` to the live project before enabling deletion there. deletion uses an administrator-only journal event. clients need the updated site to replay that event, so refresh open copies when rolling it out.

historical entries replayed from the firebase journal retain their recorded points target and manual elo edits. older imported or baseline snapshots can lack this metadata. for affected matches with no recoverable target, recalculation uses 11 points, and legacy ratings are reconstructed from the stored deltas and final ratings.

