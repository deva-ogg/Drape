# Deploying Drape

[Back to the project](../README.md) · [Live app](https://drape-wardrobe-theta.vercel.app/)

The hosted Drape app already has a database. The setup below is for a **new deployment with its own Supabase project**. Applying the initial schema again to an existing instance will fail.

## 1. Configure the server

Choose the final HTTPS origin for the app. Update `origin` in [`src/wardrobe.cjs`](../src/wardrobe.cjs) to that exact origin without a trailing slash. The API checks this value on each request. Update [the privacy notice](../web/privacy.html) with the appropriate operator, contact details and data location.

For a custom domain, replace [the install QR code](../web/icons/install.png) with one pointing to `https://your-domain.example/?install=1` and change the hostname check in [the install guide](../src/mobile.js). Other hosts hide the QR code so visitors stay on the correct deployment. Serve the app at the root of the HTTPS origin.

The build generates a new service worker revision when the app shell changes. The worker caches only the listed static files. Keep API responses and user photos out of that list. To test an update, close all open Drape windows, reopen the app online, then check that a saved guest outfit opens offline.

Configure these environment variables on Vercel. Keep the values out of the repository and browser bundle.

| Variable | Value |
| --- | --- |
| `DRAPE_URL` | Supabase project URL |
| `DRAPE_PUBLIC` | Supabase publishable key |
| `DRAPE_SERVER` | A unique random 32-byte secret encoded as 64 hexadecimal characters |
| `DRAPE_GOOGLE_CLIENT_ID` | Optional web client ID for Google sign-in |

For Google sign-in, register the deployed origin as an authorized JavaScript origin for the web client. The server verifies the Google ID token, audience and nonce. This flow requires no OAuth client secret.

## 2. Prepare the database

Set `DRAPE_SERVER` in a private shell environment to the same string used by the server. Run the following command to print only its lowercase SHA-256 digest.

```sh
node -e "const s=process.env.DRAPE_SERVER; if(!s || !/^[0-9a-f]{64}$/i.test(s)) throw Error('Check DRAPE_SERVER'); console.log(require('node:crypto').createHash('sha256').update(s,'utf8').digest('hex'))"
```

Replace each `@DIGEST@` placeholder with that digest in a temporary copy of the SQL. Keep the placeholders in Git. Apply the scripts once in this order using the Supabase SQL editor.

1. [`privacy.sql`](../privacy.sql) creates the private wardrobe, account and session tables and the server entry point.
2. [`hardening.sql`](../hardening.sql) restricts direct client access. If the project has no `public.rls_auto_enable()` function, omit only the first `revoke` statement.
3. [`identity.sql`](../identity.sql) adds Google account linking and one-use recovery codes.
4. [`social.sql`](../social.sql) adds posts, reactions, reports and three Drape Studio sample looks.

## 3. Build and deploy

Run these commands from the repository root after editing the source.

```sh
node build.cjs
node build.cjs --check
node --check web/drape.js
node --check web/api/wardrobe.js
```

Commit the regenerated bundles. Set the Vercel project root to [`web/`](../web/). The [Vercel configuration](../web/vercel.json) runs `node build-vision.cjs` and serves `public/`. The serverless handler lives at [`web/api/wardrobe.js`](../web/api/wardrobe.js).

For a local static build, follow the [development instructions](../README.md#local-development). The build verifies the pinned downloads, extracts the image encoder using `vision-parts.json`, and packages the models and ONNX Runtime Web. Keep `web/public/` and model binaries out of Git. Change the versioned asset directory in the build, worker and cache settings together when upgrading the models or runtime.

## 4. Verify the deployment

- Open a fresh guest session and build a look with sample pieces. Try a photo upload and check the suggested garment type and color.
- Create two test accounts. Confirm a private upload in the first account stays hidden from the second. Sign into the first account on another device and verify the saved outfit syncs.
- Publish a test look with sample imagery you have permission to share. Check that the second account can recreate it, swap a piece and save the result. Delete the test post afterward.
- Test recovery with a disposable account. Check that a used code cannot be reused and that resetting the password revokes earlier sessions.

## Operating notes

### Photos and matching

The first garment scan downloads about 20 MB of runtime and image model assets. A worn photo uses about 9 MB more for pose estimation. Browsers can cache these files. If detection fails, manual tagging remains available.

A saved scan includes a compact numerical description of the photo. Drape can compute missing descriptions for older garments locally when comparing alternatives. Type and color take priority over appearance. A personal recreation needs a top and bottom or a dress with another piece to be saved. Find it in **Saved → Outfits**. Community bookmarks live in **Discover → Bookmarks**.

A photo-only post stores a resized photo and tagged thumbnails. It does not add those pieces to the poster’s private wardrobe. Published copies are independent of private garment edits. A post stays visible until removed, even if the original garment is deleted.

### Account access and privacy

New password accounts receive a one-use recovery code. Existing users can generate or replace it in **Login & recovery**. Recovery requires a saved code or a linked Google identity. There is no email reset. Link Google from an existing account to retain its wardrobe. A new Google signup with an unlinked identity creates a separate account.

Importing guest items leaves a copy in that browser. Users on shared devices should remove the guest copy when finished. The server uses scrypt with individual salts and a 14-day Secure, HttpOnly, SameSite Strict session cookie. A separate presence cookie allows the browser to skip guest requests. It cannot authenticate a session. Trusted database administrators can access stored photos. Photos are not end-to-end encrypted.

### Limits and monitoring

| Resource | Limit |
| --- | --- |
| Wardrobe | 150 uploads through the app and 500 saved outfits per account |
| Posts | Up to 4 pieces per look and 100 retained posts per account |
| Activity | 12 retained posts per 24 hours and 8 retained comments per minute per account |
| Pagination | 6 posts or 40 comments per page |
| Weekly challenges | Rotate on Mondays at 00:00 UTC |

Monitor storage, request counts and egress. Login attempts are rate limited by account and IP. Public signup has no email verification or automated abuse challenge.

### Manual moderation

Review reports regularly in the private Supabase SQL editor with an administrator account. There is no automatic content review or alerting. Keep reporter identities confidential. This query lists reports with the post caption and any flagged comment still available.

```sql
select r.id, r.created, r.val as reason, r.post, p.author,
       p.body->>'caption' as caption, c.actor as commenter, c.val as comment
from drape_private.events r
join drape_private.posts p on p.id=r.post
left join drape_private.events c on c.kind='comment' and c.post=r.post and c.id::text=r.target
where r.kind in ('report','flag')
order by r.created desc;
```

Deleting a post removes its comments, reactions and reports, and detaches any remixes. Blocking hides each person’s posts and comments from the other. It cannot revoke downloaded copies.

### Previous test coverage

Development checks used isolated browsers and a temporary PostgreSQL engine with a simulated PostgREST transport. They covered session isolation, stale writes, password changes, code reuse, account linking, rate limits, social actions and wardrobe matching. Live checks included Google sign-in, account recovery, synced photos and saved outfits, and global logout.

In one local simulation, 60 synthetic photos took two API requests and 20 immediate edits took one save. All 200 metadata reads at concurrency 10 succeeded, with a 95th percentile latency of 56 ms. These local numbers do not predict production capacity. The sample wardrobe and two stock photos used for AI checks do not establish an accuracy rate.
