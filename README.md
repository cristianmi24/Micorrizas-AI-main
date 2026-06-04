<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/1c90ea32-cc53-4970-9213-7aef8f1db117

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`
## Docker (recommended for production-like runs)

### Quick start with docker compose (includes MySQL)

1. Copy env:
   ```powershell
   copy .env.example .env
   # edit .env with your GEMINI_API_KEY (optional) and strong passwords
   ```

2. Build & run the full stack:
   ```powershell
   docker compose up --build
   ```

3. App: http://localhost:3000
   - MySQL will be initialized with schema automatically (via initdb).
   - The ML model is (re)trained at image build time for full compatibility.

### Plain docker (no compose, you provide your own MySQL)

```powershell
docker build -t cristianmi2404/micorrizas-ai:latest .
docker run --rm -p 3000:3000 \
  -e MYSQL_HOST=your-mysql-host \
  -e MYSQL_USER=... -e MYSQL_PASSWORD=... -e MYSQL_DATABASE=micorrizas_ai \
  -e GEMINI_API_KEY=... \
  cristianmi2404/micorrizas-ai:latest
```

### Key notes
- Pre-trained model is baked during build (guaranteed to match the scikit-learn version in the image).
- /api/health is available for container healthchecks.
- For auth, create users via your own flow or seed the `users` table (passwords are bcrypt-hashed; never store plaintext).
- Persistent data lives in the `mysql` volume when using compose.
