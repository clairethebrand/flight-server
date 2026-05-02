# Flight Wellness Booking Server

Express server for Flight Wellness bookings with admin dashboard.

## Deploy on Render.com (free)

1. Push this repo to GitHub
2. Go to render.com → New → Web Service
3. Connect your GitHub repo
4. Set environment variable: ADMIN_PASSWORD = your chosen password
5. Start command: node server.js
6. Deploy

## Admin Dashboard

Visit: https://your-render-url.onrender.com/admin

## Endpoints

- POST /submit — receives booking data from website
- GET /admin — login page
- GET /admin/dashboard — view all bookings
- GET /admin/export — download CSV
