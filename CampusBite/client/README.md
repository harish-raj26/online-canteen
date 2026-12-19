# CampusBite client

The React and Vite frontend loads menu items from the Express API and submits
orders to it.

## Run locally

From the project root, start the backend in one terminal:

```cmd
cd server
npm run dev
```

In a second terminal from the project root, start the frontend:

```cmd
cd client
npm run dev
```

The frontend uses `http://localhost:5000` as its default API URL. To change it,
copy `.env.example` to `.env` and set `VITE_API_URL`.

## API requests used

- `GET /api/menu` loads the menu.
- `POST /api/orders` submits the selected menu item IDs and quantities.
