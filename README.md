<h1 align="center">
  <img src="docs/drape.svg" width="39" alt=""> Drape
</h1>

<p align="center">Plan outfits around clothes you own and recreate looks you discover.</p>

<p align="center">
  <strong><a href="https://drape-wardrobe-theta.vercel.app/">Open the live app</a></strong>
  &nbsp; · &nbsp; <a href="https://drape-wardrobe-theta.vercel.app/?install=1">Install on your phone</a>
  &nbsp; · &nbsp; <a href="#screenshots">Screenshots</a>
  &nbsp; · &nbsp; <a href="#local-development">Local development</a>
  &nbsp; · &nbsp; <a href="docs/deployment.md">Deployment guide</a>
</p>

[![Drape’s desktop wardrobe with clothing filters and a row of five items, from a striped Oxford to a leather shoulder bag](docs/screenshots/wardrobe.jpg)](https://drape-wardrobe-theta.vercel.app/)

**Try it without an account.** Open [Drape](https://drape-wardrobe-theta.vercel.app/), select **Get outfit ideas**, and choose **Wide-leg jeans** under **Style around**. Switch the occasion from **Weekend** to **Work** to see how Drape styles the same pair of jeans.

## Screenshots

<p align="center">
  <a href="docs/screenshots/outfits.jpg"><img width="32%" src="docs/screenshots/outfits.jpg" alt="Weekend outfit ideas built around wide-leg jeans"></a>
  <a href="docs/screenshots/discover.jpg"><img width="32%" src="docs/screenshots/discover.jpg" alt="Discover with the weekly challenge and Soft tailoring from Drape Studio"></a>
  <a href="docs/screenshots/recreate.jpg"><img width="32%" src="docs/screenshots/recreate.jpg" alt="Recreate compares the original outfit with pieces from a demo wardrobe"></a>
</p>

In **Soft tailoring**, the original outfit pairs a blue Oxford shirt and gray trousers with black loafers. The demo wardrobe has the shirt and trousers, but its only shoes are white sneakers. Drape labels them as an alternative and lets you swap or skip them before saving.

## What you can do

- **Build a wardrobe.** Upload a clothing photo, review the suggested garment type and color, then filter your collection or favorite a piece.
- **Plan a look.** Pick an occasion, choose a starting piece, and save combinations you want to wear again.
- **Recreate a post.** Compare a look with your wardrobe piece by piece. Save your version privately or share a remix that credits the original creator.
- **Share what you wore.** Post a full outfit photo or a board of selected items. Follow creators, join weekly challenges, bookmark looks, and ask for styling advice.

## How matching works

Drape first looks for clothes in the same category. It ranks candidates by garment type and color, then factors in visual similarity, style, and favorites. If a category is missing, Drape shows the gap. Sample pieces are available as optional previews.

**Photo recognition runs in your browser.** A web worker runs TinyCLIP and MoveNet through ONNX Runtime Web. You can correct the suggestions, especially when clothing is layered or partly hidden. See the [model credits](web/ai-notices.txt).

Guest wardrobes stay in the current browser. Sign in to sync a private wardrobe across devices and use Discover. Publishing shares a copy of the selected items or outfit photo with other signed-in members. [Read the privacy notice](https://drape-wardrobe-theta.vercel.app/privacy.html).

## Install on your phone

The [Android project](android/) packages Drape as a signed APK for direct sharing. You can also install Drape from the browser on Android or iOS.

Open the [install guide](https://drape-wardrobe-theta.vercel.app/?install=1) on your phone. On a computer, the guide shows a QR code you can scan.

- **Android** · Open Drape in Chrome and tap **Install**. If the prompt is unavailable, open Chrome’s menu and choose **Install and create shortcut** or **Add to Home screen**, then **Install**.
- **iPhone and iPad** · Open Drape in Safari and choose **Share → Add to Home Screen**. Enable **Open as Web App** if shown, then tap **Add**.

Sign in with the same account to sync your wardrobe. If you started as a guest, sign in and use **Import guest wardrobe** in the original browser first. A home-screen app can use separate storage.

After the first online visit finishes caching the app, you can browse guest pieces and plan looks offline. Account sync, Discover and the first download of the photo recognition models need a connection.

## Local development

Use Node.js LTS and npm. The first build downloads the pinned models from Hugging Face and verifies their checksums.

```sh
git clone https://github.com/deva-ogg/Drape.git
cd Drape
node build.cjs
cd web
npm ci
node build-vision.cjs
npx --yes serve@14.2.4 public
```

Open the local URL printed by the server to explore guest mode. Sign-in, cross-device sync, and Discover require the Node.js API and a Supabase database. Follow the [deployment guide](docs/deployment.md) to configure them.

| Path | Purpose |
| --- | --- |
| [`src/`](src/) | Editable JavaScript for the wardrobe, recognition, matching, accounts, and API |
| [`build.cjs`](build.cjs) | Assembles the client and server bundles |
| [`web/`](web/) | Vercel project root with the interface, API, worker, and model build |
| [`docs/deployment.md`](docs/deployment.md) | Database setup, environment variables, account recovery, and moderation |

After editing `src/`, run `node build.cjs` from the repository root and commit the updated bundles. Run `node build.cjs --check` to verify that they match the source.

