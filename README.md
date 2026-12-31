# मनोज ज्वाला — website, bookshop aur admin

| Folder | Kya hai |
|---|---|
| `web/` | Website aur admin panel (Next.js 16, React 19, TypeScript, Tailwind 4) |
| `api/` | REST API (core PHP, bina composer) — login, content, dukaan, payment, email, SEO, statistics |
| `api/database/` | Tables (`schema.sql`), badlav (`migrations/`) aur shuruaati content |
| `api/public/media/` | Upload ki hui aur website ki tasveerein |
| `api/storage/` | Backup, log, private files (digital books). Internet se nahi khulta |
| `.dev/` | Sirf is computer ka database |

Aapki original photos, PDF aur `manojjwalawebsite/` jaise ke taise hain. Website unhe badalti nahi.

## Is computer par chalana

`start.cmd` par double-click karein. Teen chhoti windows khulengi (database, API, website) aur browser mein <http://localhost:3000> khulega. Band karne ke liye teeno windows band kar dein.

Admin: <http://localhost:3000/admin>. Pehli baar ka email aur password `api/storage/initial-admin.txt` mein hai. Password badalte hi yeh file apne aap hat jaati hai.

## Server par lagana

**Server mein chahiye**

- Node.js 20.9 ya naya (22 LTS behtar)
- PHP 8.2 ya naya, in extensions ke saath: `pdo_mysql`, `mbstring`, `curl`, `openssl`, `gd` (WebP ke saath), `fileinfo`, `dom`, `iconv`, `zlib`
- MySQL 8 ya MariaDB 10.6+
- Cron job aur HTTPS

Saadhi shared hosting jahan Node.js nahi chalta, kaafi nahi hai. Hostinger ki Web Hosting (jisme "Web app" ka option ho) chalegi: uska tareeka neeche alag likha hai. VPS ke liye agle char kadam.

**1. API**

```bash
cd api
php bin/install.php --db-host=127.0.0.1 --db-user=USER --db-pass=PASSWORD --db-name=manojjwala --web-url=https://manojjwala.com --admin-email=AAPKA_EMAIL
```

Yeh `.env`, tables, roles, pehla admin aur shuruaati content banata hai. Jis database mein pehle se tables hain, use yeh haath nahi lagata.

Agar is computer ka content hi server par chahiye: yahan **Security › Backup** se database aur media ka backup banayein, server par install ke baad database ki file import karein aur media ko `api/public/media/` mein kholein. `api/.env` ka `APP_KEY` bhi wahi rakhein, warna save ki hui payment aur email keys padhi nahi jaayengi.

Apache ya nginx ko PHP ke liye sirf `api/public/` dikhayein, aur woh sirf andar se khule (jaise `127.0.0.1:8088`). Upload limit 40 MB rakhein (`upload_max_filesize=40M`, `post_max_size=42M`).

```apache
Listen 127.0.0.1:8088
<VirtualHost 127.0.0.1:8088>
  DocumentRoot /var/www/manojjwala/api/public
  <Directory /var/www/manojjwala/api/public>
    AllowOverride All
    Require all granted
  </Directory>
</VirtualHost>
```

`mod_rewrite` aur `mod_headers` on hone chahiye. PHP ko `api/storage/` aur `api/public/media/` mein likhne ki ijazat chahiye.

**2. Website**

`web/.env.example` ko `web/.env.production.local` naam se copy karein aur bharein:

```ini
SITE_URL=https://manojjwala.com
API_INTERNAL_URL=http://127.0.0.1:8088
REVALIDATE_SECRET=api/.env wala hi
```

```bash
cd web
npm ci
npm run build
npm run start
```

Ise pm2 ya systemd se chalayein taaki server restart par khud shuru ho. `SITE_URL` ya `API_INTERNAL_URL` badalne par dobara `npm run build` karein.

**3. Domain**

```nginx
server {
  listen 443 ssl http2;
  server_name manojjwala.com;
  client_max_body_size 42m;
  location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

`www` ko isi domain par redirect karein. Website visitor ka IP khud API ko batati hai. Cloudflare aage ho to website use khud pehchaan leti hai; koi aur proxy nginx ke aage ho to website ki env mein `PROXY_HOPS=1` likhein, warna har visitor proxy ke pate ka dikhega. Cloudflare mein `/api/*` aur `/admin*` ko cache na karein, "Bot Fight Mode" band rakhein (free plan mein payment ke webhooks ko usse bahar nahi rakha ja sakta), `api` ka record "DNS only" rakhein, aur `api/.env` mein `WEB_INTERNAL_IP` par server ka IP likhein.

**4. Cron job, har 10 minute**

```cron
*/10 * * * * php /var/www/manojjwala/api/bin/cron.php >> /var/log/manojjwala-cron.log 2>&1
```

Iske bina yeh kaam nahi honge: scheduled newsletter, email flows, automatic backup, email summary, bina payment wale purane order band karna, SEO ki roz ki jaanch, purani statistics saaf karna. Schedule kiye hue articles cron ke bina bhi samay par dikhte hain.

## Hostinger par lagana (Web app + PHP)

Do websites banti hain: `manojjwala.com` (Node.js Web app) aur `api.manojjwala.com` (PHP/HTML). Dono ek hi plan mein.

**1. Package banayein** (local database chalu ho)

```bash
node deploy/pack.mjs
```

`deploy/out/` mein yeh files banti hain. Inme secret keys hain, isliye inhe kisi ko na bhejein, na GitHub par daalein.

- `1-api.zip`, `1-media-*.zip`: API aur photos
- `2-database.sql.gz`: is computer ka content
- `3-website.zip`: website

**2. API**

1. hPanel › Websites › Add website › PHP/HTML, address `api.manojjwala.com`, "Start empty".
2. File manager mein `public_html` ke **bahar** (`api.manojjwala.com` folder mein) `1-*.zip` aur `2-database.sql.gz` upload karke wahin extract karein. `public_html` ki `default.php` hata dein.
3. Databases › Create database. Naam, user aur password `.env` ki `DB_NAME`, `DB_USER`, `DB_PASS` lines mein likhein.
4. File manager ke terminal mein:

```bash
find . -type d -exec chmod 755 {} +; find . -type f -exec chmod 644 {} +; chmod 600 .env
mv 2-database.sql.gz storage/backups/mj-move-1-000000.sql.gz
php -r 'require "src/bootstrap.php"; App\Services\Backup::restore("mj-move-1-000000.sql.gz"); echo "ok";'
rm 1-*.zip storage/backups/mj-move-1-000000.sql.gz
```

5. Advanced › Cron Jobs mein har 10 minute par `bin/cron.php` lagayein.

**3. Website**

Add website › Web app, address `manojjwala.com`, `3-website.zip` upload karein. Framework Next.js, Node.js 22 ya naya, build command `npm run build`. Baaki values `.env.production` mein pehle se hain. Build webpack se hota hai (`next build --webpack`), kyunki Hostinger ke Linux par Turbopack nahi chalta.

Code badalne par: naya package banayein aur hPanel › Websites › `manojjwala.com` › Settings mein "Upload new files" chun kar `3-website.zip` dein, phir "Save and redeploy" dabayein (kareeb 2 minute, tab tak purani website chalti rehti hai). API ke liye sirf `src`, `config`, `bin`, `database` aur `public_html/index.php` badlein, phir `php bin/migrate.php` chalayein. Server ki `.env`, `storage` aur `public_html/media` ko na chhuyein, aur database dobara import na karein, warna live orders aur messages mit jaayenge.

## GitHub

Repo mein sirf code hai. `.env`, database, uploads, asli photos aur `deploy/out/` `.gitignore` mein hain. `api/bin/install.php` se bilkul nayi installation ke liye `api/database/seed/assets/` ki photos chahiye, jo sirf is computer par hain.

## Update karna

```bash
cd api && php bin/migrate.php
cd ../web && npm ci && npm run build
```

`migrate.php` pehle backup banata hai, phir sirf naye badlav lagata hai. Kabhi update ke saath behtar texts bhi aate hain (`api/database/texts`): `php bin/texts.php --try` dikhata hai kya badlega, `php bin/texts.php` laga deta hai. Jo text aapne admin mein khud badla hai, use ye nahi chhedta. Uske baad website restart karein.

## Pehli baar kya bharna hai

| Kahan | Kya |
|---|---|
| Settings › Domain & email | SMTP. Iske bina koi email nahi jaata |
| Settings › Payments | Razorpay, Cashfree, UPI, bank, COD |
| Bookshop › Shipping, Settings › Shiprocket | Delivery ka kharch aur courier |
| Settings › Integrations | Google Analytics, Search Console, Bing, PageSpeed, Microsoft Clarity |
| Marketing › Email templates / Email flows | Automatic email band aate hain. Dekh kar on karein |
| Analytics › Counting | Recording band aati hai. On karne par bhi sirf usi visitor ki hoti hai jo haan kahe |
| Bookshop › Books | Keemat, ISBN, stock |
| Settings › Social links | Facebook, YouTube, X. Bharte hi topbar, footer aur Google ke data mein aa jaate hain |

Payment company ke dashboard mein yeh webhook address dein:

- Razorpay: `https://manojjwala.com/api/v1/webhooks/razorpay`
- Cashfree: `https://manojjwala.com/api/v1/webhooks/cashfree`

## Kya kahan badalta hai

| Kaam | Admin mein kahan |
|---|---|
| Topbar: date, chalta samay, mobile, email, social links | Website › Header |
| Page ka upar wala hissa (breadcrumb, photo ka shape aur focus) | Website › Pages › page kholein › Page heading |
| Cart sidebar mein khule ya poore page par | Website › Cart |
| Home ke banner, menu, footer, rang, font, effects | Website › Banners, Menus, Footer, Theme & style |
| Article page: contents, reading tools, share, author, lekhak ke vichar wali line | Website › Article page |
| Sawaal-jawaab | Content › FAQs |
| Lekh, pustak ya page ka text: font, size, rang, table, photo, video, columns, box, button | Kisi bhi entry ka Content box |
| Policies (terms, refund, shipping, privacy) | Website › Pages |
| Donation receipt (PDF) | Settings › Donation receipt |
| Lekhak ki profile, jo Google padhta hai | SEO › Author profile |
| Har page ka title, description, keywords | SEO › Meta editor, ya usi page ka SEO tab |
| Google Discover ki taiyari | SEO › Google Discover |
| Tasveeron ke ALT text | SEO › Picture texts |
| Poori website ki SEO jaanch | SEO › Site audit |
| Apni photo, pasand, activity, 2-step login | Upar apne naam par click › My account |

### Lekh likhne wala editor

- **Font, size, rang:** shabd chunein, phir upar se font (11 Hindi + English fonts, system ke fonts aur Theme mein daale aapke apne fonts), size aur rang chunein. Size 16 matlab normal.
- **Table:** Insert › Table. Cursor table ke andar ho to row, column, heading, cells jodna, rang aur look ke tools aa jaate hain. Excel, Google Sheets ya Word ki table seedhe paste bhi hoti hai.
- **Photo:** Insert › Picture, ya photo ko seedhe text mein kheench kar chhodein ya paste karein. Photo ke kinare ki line kheenchne se woh chhoti-badi hoti hai.
- **Video:** YouTube, Vimeo ya Spotify ka link khaali line mein paste karein.
- **`/`** khaali line mein likhne se sab cheezon ki list khulti hai. **Ctrl+K** link, **Ctrl+F** khojna aur badalna.
- Daayein kone ka button editor ko poori screen par kholta hai. Esc se wapas.

### Panels chhote-bade karna

Do hisson ke beech ki line ko mouse se kheenchein: sidebar, form aur preview, page builder, email designer, theme, dashboard, sab jagah. Line par double-click se purana size wapas aata hai. Sidebar ko bahut chhota karne par sirf icons bachte hain. Size usi browser mein yaad rehta hai. Sab ek saath wapas karna ho to **My account › My data › Put back**.

Login do tarah se hota hai: password se, ya email par aaye code se. Code ke liye SMTP bhara hona chahiye. Ise Security › Two-step login mein band kar sakte hain.

Donation receipt ki PDF website hi banati hai, isliye `api/.env` mein `WEB_INTERNAL_URL` aur `REVALIDATE_SECRET` sahi hone chahiye.

## Google mein laana

1. Website ko domain par live karein. Jab tak domain khaali page dikhata hai, Google ise nahi jodega.
2. Google Search Console mein `manojjwala.com` jodein aur `https://manojjwala.com/sitemap.xml` submit karein.
3. **Settings › Integrations** mein Search Console jodein. Uske baad clicks, search ke shabd aur indexing admin mein dikhenge.
4. **SEO › Site audit** chalayein aur jo laal dikhe use theek karein.

Google Discover mein aane ki guarantee koi nahi de sakta. Website apni taraf se zaroori cheezein deti hai: badi 16:9 tasveer, sahi title, lekhak, taarikh aur feed.

## Backup

**Security › Backup** se kabhi bhi, ya cron se apne aap. Files `api/storage/backups/` mein banti hain. Doosri disk par rakhni ho to `api/.env` mein `BACKUP_DIR` likhein. Ek copy hamesha server ke bahar rakhein. Visitor recordings backup mein nahi jaatin.

## Jaanch (developer ke liye)

```bash
cd api && node --test tests/api.test.mjs     # alag "…_test" database, nakli payment aur courier server
cd web && npm run typecheck && npm run lint && npm run build
```
