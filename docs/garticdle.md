# Garticdle catalogue

## V2

The managed catalogue starts empty in PostgreSQL. The V1 JSON export remains archived. Signed-in submissions become active immediately. A partial unique index rejects duplicate names for a creator, and a per-account lock enforces five successful submissions in a rolling 24-hour window.

Contributors can upload PNG, JPEG or WebP originals up to 4 MB after confirming they own the illustration or have permission to publish it. The original bytes, MIME type and crop are stored with the OC. Public portrait reads require an active OC. Administrators can edit inactive entries and moderate or delete any entry. An edited answer keeps its original clues for that Paris day. If the answer is deactivated or deleted, the Daily pauses without revealing its identity. Reactivating the same OC restores the puzzle.

**PLAY GARTICDLE** opens the Daily. **Add an OC** opens the shared editor. The first request with an eligible OC saves the answer snapshot for that Paris date. The list of guesses keeps using the active catalogue. Subsequent days favour unseen characters, then the least recently selected. With one active OC, it repeats. With an empty catalogue, the game waits for an eligible entry.

The isolated local admin page remains available directly at `/garticdle/admin`. Local practice and its reset use a loopback server and a loopback database. Vercel uses normal Twitch sessions and ADMIN roles.

### Production handoff

1. Confirm with Neon metadata that the approved connection targets the current Anniversary branch and check `SitePublication = PRIVATE`. Obtain explicit permission for backup and migration before changing that branch.
2. Create a full custom-format PostgreSQL dump in a restricted local folder outside Git and cloud sync. Validate with `pg_restore --list`, test a restore in an isolated PostgreSQL instance, and record the SHA-256. Store the connection in an approved secret mechanism and keep it out of command history and logs.
3. Use a clean checkout of the approved commit and a Prisma config that points only at the independently verified Neon Anniversary connection. The project config loads `.env.local` with override enabled outside Vercel, so establish and verify the connection in the isolated migration directory before any command. Run `prisma migrate status`. Proceed with `prisma migrate deploy` only if the only pending migrations are `20261201190000_garticdle_catalog` and `20261202190000_garticdle_submission_guards`. Both are additive and contain no inserts. Confirm migration status again and count zero rows in both Garticdle tables before accepting submissions.
4. With deployment authorization, prepare a Vercel candidate using `vercel deploy --prod --skip-domain`. Verify PRIVATE in the anonymous browser, then test Twitch sign-in, submission with permission, and Daily stability in an approved test environment. Promote only after explicit approval.

Garticdle uses the existing `DATABASE_URL` and `AUTH_SECRET`. Submissions use the existing Twitch Auth.js configuration. Portraits use PostgreSQL bytes and require neither a new Blob credential nor a local image directory.

## V1 archive

The starting catalogue comes from the local Silly Gallery snapshot dated 25 November 2026. The import used `ocs.csv` for names, creator accounts, enabled status and documented species, and `caracteristiques.md` for individually reviewed traits. `top100-ocs.csv` and `creators.csv` provide context without turning creator popularity into a character attribute.

The snapshot contains 1,356 OCs, of which 1,110 are marked enabled. The 77 playable entries have a name, a creator, a reference listed in the source and at least one verified clue besides creator. The reference links and descriptions stay out of the game catalogue. Species combines normalized CSV values and explicit species or forms from the documented review and descriptions. The physical-features lists contain positively documented traits. Their absence means the field is unknown. A match compares the documented values and may change when the catalogue is corrected.

| Field | Coverage |
|---|---:|
| Creator | 77 / 77 |
| Species | 44 / 77 |
| Physical features | 57 / 77 |
| Pink hair in the source review | 8 documented cases |

Gender, eye colour, skin or fur colour, and main colours lack systematic structured coverage. Hair colour is also excluded because the reviewed examples focus on pink hair. Gender is never inferred from appearance.

The archive in `lib/garticdle-catalog.json` is separate from the managed catalogue and is not seeded into it.

All portraits in V1 are generic initial placeholders. Any later portrait needs permission from the relevant rights holder before adding it.
