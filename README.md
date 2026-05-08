# Melon Mart

A simple e-commerce website for selling melons with an admin panel.

## Features

- Product catalog (Watermelon, Honeydew, Sweet Melon)
- Shopping cart
- Order placement with customer details
- Admin panel to view orders (password protected)
- MySQL database for orders

## Local Development

1. Install dependencies: `npm install`
2. Set up MySQL database (run the provided script)
3. Start server with your MySQL credentials:
   - PowerShell:
     ```powershell
     $env:MYSQLPASSWORD = "your_mysql_password"
     npm start
     ```
   - CMD:
     ```cmd
     set MYSQLPASSWORD=your_mysql_password && npm start
     ```
   If you also use a non-root user, add `MYSQLUSER`:
     ```cmd
     set MYSQLUSER=your_user && set MYSQLPASSWORD=your_password && npm start
     ```
4. Open http://localhost:3000

## Free Deployment to Railway

1. Sign up for [Railway](https://railway.app) (free, no credit card)
2. Install Railway CLI: `npm install -g @railway/cli`
3. Login: `railway login`
4. In your project folder: `railway init` (choose Node.js)
5. Add MySQL: `railway add mysql`
6. Deploy: `railway up`
7. Your site will be live at the URL shown in Railway dashboard (free subdomain)

Railway automatically sets database environment variables.

## Domain Setup (Paid)

To get melonmart.com:
1. Buy domain from Namecheap, Porkbun, etc. (~$10/year)
2. In Railway dashboard, add custom domain
3. Point domain DNS to Railway

## Alternative Free Hosting

If you want completely free (no domain):
- Deploy to Railway as above, use the free subdomain (e.g., melonmart.up.railway.app)
- Or use Render.com free tier: similar to Heroku, but MySQL add-on costs ~$7/month

## Completely Free Option

Use Railway's free tier (no credit card required):
- Hosting: Free
- MySQL database: Free
- URL: Free subdomain like `melonmart.up.railway.app`

Domain name (melonmart.com) requires purchase (~$10/year), but you can start with the free URL and upgrade later.

## SEO

Basic meta tags added. For better SEO, add more content, sitemap, etc.