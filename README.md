# Drape

[Open Drape](https://drape-wardrobe-theta.vercel.app/) to build a wardrobe, get outfit ideas and recreate looks from the community. Image recognition runs in the browser. Private wardrobes sync across devices after sign-in.

## Development

The editable browser and server modules are in `src/`. The deployable `web/` folder includes the assembled JavaScript, page markup, styles, worker, model build script and dependency lockfile. The SQL scripts in the repository root provision a separate Supabase project.

Run these commands from the repository root with a current Node.js LTS release.

```sh
node build.cjs
node build.cjs --check
node --check web/drape.js
node --check web/api/wardrobe.js
cd web
npm ci
node build-vision.cjs
```

Commit the regenerated JavaScript alongside changes in `src/`. Deploy only `web/` to Vercel. The generated `web/public/` folder, model binaries and dependencies stay out of Git. Keep credentials in the deployment environment and use the SQL digest placeholders when provisioning a separate database. The live database is already provisioned.

## AI and photo posts

Deploy the web directory with its vercel.json build command and public output folder. The API stays under api. Use npm ci, then node build-vision.cjs for a fresh static build. Network access to Hugging Face is required at build time. The script verifies pinned hashes, extracts just the vision graph via vision-parts.json and bundles the models and ONNX Runtime Web under ai-v1. Change the asset version when updating model or runtime versions. The shipped drape.js contains the label vectors. See ai-notices.txt for model credits and licenses.

Add clothes suggests a single garment type from the photo and estimates color from pixels. Discover → Post outfit → Add outfit photo accepts a worn look, even with an empty wardrobe. For best results use a clear standing shot showing one person. Review the suggested pieces, add or remove tags and correct colors before publishing. Selecting an existing wardrobe board instead uses those pieces for matching and the worn photo as the cover.

Image analysis runs in a browser worker. First use downloads about 20 MB of runtime and vision assets. A worn photo also uses about 9 MB of pose weights. Later visits can use the browser cache. Inputs are resized and re-encoded by the app. Cloud wardrobes and shared posts store a compact image descriptor alongside each scanned item. The matcher prioritizes category, type and color and adds image similarity, style and favorite status. Missing descriptors on older items can be computed locally when comparing alternatives. Samples are used as labeled visual references but remain preview-only wardrobe candidates.

Outfit photos are visible to signed-in members on publication. A photo-only post stores a resized copy and tagged thumbnails within the post. The app does not add those thumbnails to the poster’s private wardrobe. Removing the post removes the stored copy from the active feed. Reports require manual review. The app does not provide automatic media moderation.

Detection is approximate. Pose crops can miss shoes, layers or accessories, especially when partially hidden. Crops and colors depend on pose and lighting. Manual tagging works if the model fails to load. The included browser tests during development used two stock photos and the bundled reference wardrobe, not a statistical evaluation of accuracy.

## Accounts

New username accounts receive a one-use recovery code. Existing users can get or replace a code under Login & recovery after entering their current password. The Forgot password form requires either a previously saved code or a linked Google identity. A reset clears the code and revokes active sessions. Without prior enrollment the app cannot identify the owner of a legacy account that has lost its password.

Set DRAPE_GOOGLE_CLIENT_ID to the public web client ID for the production origin in Google Auth Platform and deploy to enable Google sign-in. No OAuth client secret is needed. Google’s server library verifies ID tokens, including their audience, before the app checks the nonce and uses the stable subject identifier. Link an existing account from its Login & recovery screen before signing in with Google. Signing up directly with Google creates a separate username for an unlinked identity.

Select **Log in**, then **Create account**. Save the username and password in a password manager. There is no email recovery. Select the username to import guest items from the same site and browser, refresh the wardrobe, change the password or sign out everywhere. Import leaves the guest copy on the browser. Avoid guest mode on shared devices.

## Server setup

On a clean installation apply identity.sql after the initial schema, replacing its @DIGEST@ placeholder with the same digest used in privacy.sql. Run npm ci in web for the pinned Google verification library.

The current deployment has already been provisioned. Do not reapply the initial migration there. On a fresh project, set the server-only Vercel environment variables DRAPE_URL and DRAPE_PUBLIC to the Supabase project URL and publishable key. Use a unique random 32-byte secret encoded as 64 hex characters for DRAPE_SERVER. Replace @DIGEST@ in privacy.sql with the lowercase SHA-256 hex digest of the exact UTF-8 secret string. Apply privacy.sql, then hardening.sql. The first statement in hardening.sql assumes the Supabase automatic RLS event trigger exists. Update the origin in web/api/wardrobe.js if the site's production URL changes.

The server uses Node scrypt with per-account salts. The session cookie is Secure, HttpOnly, SameSite Strict and expires in 14 days. The second cookie is a presence flag used to skip guest requests. It cannot grant access. All private operations use a server credential and session-bound account lookup. Signed-in users can store 150 uploads and 500 saved outfits. Data is accessible to trusted database administrators. Photos are not end-to-end encrypted. Monitor database storage, API requests and egress in the hosting dashboards.

## Discover

On a new installation run social.sql once after identity.sql, with the same @DIGEST@ substitution. Production already has these tables. The three Drape Studio posts reference bundled samples. Weekly themes rotate on Mondays at 00:00 UTC. Feed pages contain six looks, and discussion pages contain 40 comments. The app caps published items at four per look and compresses each preview. Each account may keep up to 100 posts, with up to 12 current posts from the last 24 hours and eight current comments from the last minute. These limits count retained content.

Recreate uses category, tagged garment type or keywords, color families, style and favorites. Exact type and color take precedence over similar colors. Clothing names and type tags should describe the photos accurately. Sample suggestions are optional and cannot be saved from the recreation screen or remixed. A partial look can be saved with a top and bottom or a dress plus a second piece. Saves of personal recreations are under Saved → Outfits. Community bookmarks are under Discover → Bookmarks.

The server checks item ownership by ID at the supplied wardrobe revision. Treat shared thumbnails and descriptions as member-supplied content. Post snapshots are independent of private garment changes. Deleting a post removes its comments and reactions, including reports, and detaches remixes. A block hides the two users’ posts and comments from each other. It cannot revoke previously downloaded copies.

### Manual moderation

Review reports regularly in the private Supabase SQL editor with an administrator account. There is no automatic content review or alerting. Keep reporter identities confidential. This query lists reports with their original captions and any still-available flagged comment.

```sql
select r.id, r.created, r.val as reason, r.post, p.author,
       p.body->>'caption' as caption, c.actor as commenter, c.val as comment
from drape_private.events r
join drape_private.posts p on p.id=r.post
left join drape_private.events c on c.kind='comment' and c.post=r.post and c.id::text=r.target
where r.kind in ('report','flag')
order by r.created desc;
```

## Checks and limits

Google Auth Platform is configured for the production origin. Google sign-in and the recovery-code path were tested live. The password reset preserved the wardrobe and revoked the first session. Local checks covered one-use codes, ownership, linking an identity, and a linked-account password reset at the database layer.

The community tests used isolated desktop and mobile browsers with local PostgreSQL. They checked post visibility, unshared pieces, exact matches, substitutions, skipped categories, preview-only samples, swapping, saving across reload, credited remixes, comments, likes, bookmarks, ratings, follows, challenges, advice, authorization, reports and blocks.

Local tests used a temporary PostgreSQL engine with a simulated PostgREST transport and headless Chrome. They covered separate accounts, duplicate sessions, changes from another device, stale saves, untrusted origins, direct table grants, password changes, login throttling and revocation. A live two-browser test verified registration, photo and saved outfit sync, and global logout. The application test ran before the final Supabase advisor permission changes. Direct grant queries and the Advisor Center verified the changes.

In a local run, 60 synthetic photos required two API requests and 20 immediate edits required one save. All 200 metadata reads at concurrency 10 succeeded. The 95th percentile was 56 ms in this local simulation. This is not a production capacity estimate or an independent penetration test. Photo size affects batching. Login attempts are rate limited by account and IP. There is no email verification or automated abuse challenge for public signups.

