# Smokey's Protein Smoothies — Supplement Catalog

A website where customers can browse supplements and see which of your **5 Bali store locations** currently have each product available, then message you on **WhatsApp** to ask questions.

- No prices, no stock counts, and no checkout cart.
- Includes a private **Admin Dashboard** (`/admin`) to add products, upload photos, toggle availability for each store, and import/export spreadsheets (CSV).

---

## How to Run This on Your Computer (Step-by-Step)

Do these steps in order from top to bottom.

### 1. Install Two Free Programs
1. **Node.js** — Download the **LTS** version from [nodejs.org](https://nodejs.org) and install it.
2. **Git** — Download from [git-scm.com](https://git-scm.com) and install it.

### 2. Open the Project Folder in PowerShell
1. Open the **Start Menu**, type `PowerShell`, and open **Windows PowerShell**.
2. Type this command and press **Enter**:
   ```powershell
   cd "c:\Users\USER\Desktop\Smokeys website"
   ```

### 3. Install the Website Packages
Run this command and wait for it to finish (it may take ~30 seconds):
```powershell
npm install
```

### 4. Set Up Your Private Settings File (`.dev.vars`)
1. Copy the example settings file:
   ```powershell
   Copy-Item .dev.vars.example .dev.vars
   ```
2. Generate two random secret codes by running this command **twice**:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
3. Open `.dev.vars` in Notepad or VS Code and fill it in:
   - Paste the first random code into `SESSION_SECRET=`
   - Paste the second random code into `PASSWORD_PEPPER=`
   - Put your WhatsApp number (starting with `62`, no `+` or spaces, for example `6281234567890`) into `WHATSAPP_NUMBER=`
4. Save `.dev.vars`. *(This file is ignored by Git so your secrets and phone number stay private on your computer.)*

### 5. Create the Local Database
Run these two commands one after the other:
```powershell
npm run db:migrate:local
npm run db:seed:local
```
This creates your database tables and adds your 5 store locations + sample supplements.

### 6. Create Your Admin Login
1. Run this command (use your own email, password, and the **same** `PASSWORD_PEPPER` you put in `.dev.vars`):
   ```powershell
   node scripts/create-admin.mjs --email admin@example.com --name "Store Admin" --password "ChooseAStrongPassword123!" --pepper "YOUR_PASSWORD_PEPPER_FROM_DEV_VARS"
   ```
2. Then run the printed command to save it to your local database:
   ```powershell
   npx wrangler d1 execute smokeys-supplements-db --local --file=.wrangler/create-admin.sql
   ```

### 7. Start the Website!
Run:
```powershell
npm run dev:cf
```
When it says `Ready on http://127.0.0.1:8788`, open your browser:
- **Customer Website:** `http://127.0.0.1:8788/`
- **Admin Login:** `http://127.0.0.1:8788/admin/login`

---

## How to Put the Website Online (Cloudflare Pages + GitHub)

### 1. Log in to Cloudflare
1. Create a free account at [dash.cloudflare.com](https://dash.cloudflare.com).
2. In PowerShell, run:
   ```powershell
   npx wrangler login
   ```
   Click **Allow** in the browser window that opens.

### 2. Create Your Online Database & Image Storage
1. Create the online database:
   ```powershell
   npx wrangler d1 create smokeys-supplements-db
   ```
   Copy the `database_id` it prints, open `wrangler.jsonc`, and paste it where it says `00000000-0000-0000-0000-000000000000`.
2. Send your tables and store locations to the online database:
   ```powershell
   npm run db:migrate:remote
   npx wrangler d1 execute smokeys-supplements-db --remote --file=./migrations/seed.sql
   ```
3. Create the online image storage bucket:
   ```powershell
   npx wrangler r2 bucket create smokeys-supplement-images
   ```

### 3. Upload Your Code to GitHub
1. Create a new empty repository on [github.com](https://github.com).
2. In PowerShell, run:
   ```powershell
   git init
   git add .
   git commit -m "Initial upload"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
   git push -u origin main
   ```
   *(Your `.dev.vars` file is automatically skipped so no passwords or phone numbers are uploaded.)*

### 4. Connect GitHub to Cloudflare Pages
1. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**, pick your repository.
2. Set:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Click **Save and Deploy**.

### 5. Add Your Bindings & Private Settings in Cloudflare
In your Cloudflare Pages project, open **Settings**:
1. **Functions → Bindings:**
   - Add **D1 database**: Variable name `DB` → pick `smokeys-supplements-db`.
   - Add **R2 bucket**: Variable name `IMAGES_BUCKET` → pick `smokeys-supplement-images`.
2. **Environment variables (Production):**
   - `WHATSAPP_NUMBER` = your WhatsApp number (e.g. `6281234567890`)
   - `STORE_BRAND_NAME` = `Smokey's Protein Smoothies`
   - `SESSION_SECRET` = a new 64-character random code (click **Encrypt**)
   - `PASSWORD_PEPPER` = a new 64-character random code (click **Encrypt**)
3. Go to **Deployments** and click **Retry deployment**.

### 6. Create Your Online Admin Login
Run the admin script again with your **production** `PASSWORD_PEPPER`:
```powershell
node scripts/create-admin.mjs --email admin@example.com --name "Store Admin" --password "YourOnlinePassword123!" --pepper "YOUR_ONLINE_PASSWORD_PEPPER"
```
Copy and run the **`--remote`** command it prints:
```powershell
npx wrangler d1 execute smokeys-supplements-db --remote --file=.wrangler/create-admin.sql
```

### 7. (Recommended) Extra Lock on `/admin`
In **Cloudflare Zero Trust → Access → Applications**, add an application covering `/admin*` and `/api/admin*` and allow only your admin email address.

---

## Check That Everything Works (Tests)

```powershell
npm test
npm run build
```
