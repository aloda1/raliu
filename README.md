# raliu

## offline preview

extract the zip and open `preview.html` in a recent browser. select **încarcă un exemplu** to see a tournament at the semifinal stage, with scores already available in the elo and history views. you can also enter your own players and run a tournament from scratch.

the demo runs without firebase and stores data under separate browser keys. its administrator actions apply locally so you can test elo editing and backup import or export.

in **istoric → meciuri**, use the red × to remove a result. deleting a result also removes elimination results that depended on it and recalculates elo in recorded match order.

## live application

the root entry is `index.html`. serve this directory as a static site to use the normal routes `/`, `/elo/`, `/history/` and `/turneu/`. for example, run `python -m http.server 8000` here and open `http://localhost:8000`.

the live app keeps the existing firebase connection, authorization, event replay, and storage keys. changes made there can sync to the live tournament. browser storage is specific to the origin, so the existing site keeps access to its browser cache when the redesign runs at the same origin. use `preview.html` to test with separate data.

deploy the bundled `firestore.rules` to the live project before enabling deletion there. deletion writes a validated administrator-only restore snapshot. fresh devices replay from the latest snapshot. the snapshot must fit in one firestore document. unlock elo and backup controls in settings for the current page session. run `node regression.test.cjs` to check bracket deletion, scoring and undo. clients need the updated site to replay that event, so refresh open copies when rolling it out.

historical entries replayed from the firebase journal retain their recorded points target and manual elo edits. older imported or baseline snapshots can lack this metadata. for affected matches with no recoverable target, recalculation uses 11 points, and legacy ratings are reconstructed from the stored deltas and final ratings.


## administrator username

in Firebase Console → Authentication → Users, edit the existing administrator's email to `<username>@raliu.example` (do not create a replacement account: the existing UID is required by the security rules). choose 1–64 letters, digits, underscores or hyphens; the alias is lowercased. the password is unchanged. sign in using just the username and password. existing email logins are also accepted during migration. the synthetic address cannot receive password-reset email; keep your password and recovery access secure.
