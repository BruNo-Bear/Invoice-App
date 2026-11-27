# Vellum — Invoice & Quotation Studio

Vellum is a web app for managing company profiles, clients, branded invoices, and quotations. It uses Firebase Authentication and Cloud Firestore.

## Run locally

**Prerequisite:** Node.js 22 or later.

```sh
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy to GitHub Pages

The included GitHub Actions workflow builds and deploys the site when changes are pushed to `main`.

1. Push this project to a GitHub repository.
2. In the repository, open **Settings → Pages** and set the source to **GitHub Actions**.
3. Push to `main` or run the **Deploy to GitHub Pages** workflow manually from the Actions tab.

The Vite build automatically uses the repository subpath for project Pages sites and the root path for `<owner>.github.io` user/organization sites. For a custom domain, set the Actions variable `VITE_BASE_PATH` to `/` under **Settings → Secrets and variables → Actions → Variables**.

### Configure Firebase Authentication

In the Firebase Console for this app's project:

1. Under **Authentication → Sign-in method**, enable **Google** and save a support email.
2. Under **Authentication → Settings → Authorized domains**, add `localhost` for local development.
3. Add the Pages hostname, `<owner>.github.io` (or your custom domain). Add only the hostname—do not include `https://` or the repository path.

For example, if the Pages URL is `https://acme.github.io/vellum/`, add `acme.github.io`.

## Claude assistant setup

The Claude writing assistant is available to signed-in users with verified email addresses. It sends only the prompt entered in the assistant screen; it does not automatically send company, client, or document records. Requests are limited to 10 per user per minute.

The Claude API key is stored as a Firebase Functions secret and is never included in the GitHub Pages bundle.

1. Enable the Firebase **Blaze** plan for the project; Cloud Functions deployment requires billing.
2. Install the Firebase CLI and sign in with an account that can deploy to the configured Firebase project.
3. Install the function dependencies:

   ```sh
   cd functions
   npm ci
   cd ..
   ```

4. From the project root, set the API key as a secret:

   ```sh
   firebase functions:secrets:set ANTHROPIC_API_KEY
   ```

5. Deploy the callable function:

   ```sh
   firebase deploy --only functions
   ```

The deploy hook builds the TypeScript function before uploading it. Create an API key in the Anthropic Console and enter it only at the Firebase CLI prompt—never in source files or GitHub Pages settings. Anthropic API usage is billed separately to your Anthropic account.
