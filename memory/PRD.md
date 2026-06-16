# Divine Puja Store - Product Requirements Document

## Overview
A premium spiritual e-commerce mobile app (Expo + React Native) for selling Hindu puja-related items. Amazon-style commerce with editorial spiritual content.

## Tech Stack
- Frontend: Expo Router (React Native), TypeScript
- Backend: FastAPI (Python)
- Database: MongoDB (motor async client)
- Auth: JWT + bcrypt

## Color Palette
- Saffron #FF9933 (primary)
- Deep Maroon #800000 (secondary)
- Gold #FFD700 (tertiary)
- White / Cream backgrounds

## Implemented Features (MVP v1)

### Customer Features
- Authentication: email/password signup, login, JWT-based session
- Home feed with: Daily quote-of-day banner, categories carousel, trending products, deities row, best sellers grid, devotional videos
- Shop screen with search, category filter chips, sort (price/rating)
- Product detail with image gallery, rating, description, features, similar items, wishlist toggle, add to cart
- Cart with quantity controls, coupon input, free-shipping threshold
- Checkout with multiple addresses, payment method selection (COD/UPI/Card mock), coupon
- Order placement and order detail with tracking timeline
- Order history list
- Wishlist (add/remove)
- Saved addresses CRUD
- Profile screen with stats and menu

### Backend Routes (all under `/api`)
- POST /auth/signup, /auth/login | GET /auth/me
- GET /categories | GET /products | GET /products/{id}
- GET /spiritual/quote-of-day, /quotes, /deities, /videos
- GET /cart | POST /cart/add | PUT /cart/{pid} | DELETE /cart/{pid}
- GET/POST/DELETE /wishlist
- GET/POST/DELETE /addresses
- POST /checkout | GET /orders | GET /orders/{id}

### Seed Data
- 8 categories (Puja Samagri, Agarbatti, Diyas, Idols, Rudraksha, Yantras, Holy Books, Festival Kits)
- 16 products with images, prices, ratings
- 10 spiritual quotes
- 7 deities with mantras
- 6 devotional videos

### Coupons
- DIVINE10: 10% off
- FESTIVAL20: 20% off

## Future Enhancements
- Admin panel (CRUD for products/orders/content)
- Razorpay live integration
- OTP / Google Social Login (Emergent Auth)
- Multi-language (Hindi, Telugu, Tamil)
- AI-powered daily quotes (Emergent LLM Key)
- Product reviews submission
- GST invoice PDF
- Loyalty points & referral
