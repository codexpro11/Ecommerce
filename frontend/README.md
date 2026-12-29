# Storefront

React and Vite frontend for the shop. The API lives in `../productSite`.

```sh
npm install
npm run dev     # http://localhost:5173, sends /api to http://localhost:8080
npm run build
npm run lint
```

Set `VITE_API_BASE` if the API is not served under `/api` on the same address.

## Where things are

| Path | What it holds |
|---|---|
| `src/config/brand.js` | Shop name, tagline and social links |
| `src/index.css` | Colours, type, spacing, buttons and form fields |
| `src/api` | Every request to the server, and the Razorpay payment flow |
| `src/context` | Catalogue, bag, wishlist and assistant, shared by all pages |
| `src/components` | Building blocks, grouped by where they are used |
| `src/pages` | One file per route (see `src/App.jsx`) |

## Good to know

- **Photos:** a product photo with a plain white background is cut out and placed on its category's
  coloured paper (`src/lib/cutout.js`). Any other photo fills the frame.
- **Ready for later:** the shop shows these as soon as the API sends them on a product:
  `originalPrice` (discount), `rating` and `reviewCount` (stars), and `reviews`, a list of
  `{ id, author, rating, text, date }`.
- **Accounts:** the server has none. `/account` and `/orders` keep the shopper's details and order
  numbers in their own browser, and load each order with its number and email.
- **Shop management:** `/manage`, `/manage/orders`, `/add-product` and `/update-product/:id` have no
  login, because the API behind them has none.
- The hero and backdrop images in `src/assets` were rendered for this shop.
