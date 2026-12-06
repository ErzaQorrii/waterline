import { createBrowserRouter } from "react-router";
import { AppShell } from "./components/AppShell";
import { CheckPage } from "./pages/CheckPage";
import { NotFoundPage } from "./pages/NotFoundPage";

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { index: true, element: <CheckPage /> },
      { path: "catalog", lazy: async () => ({ Component: (await import("./pages/CatalogPage")).CatalogPage }) },
      { path: "brands/:slug", lazy: async () => ({ Component: (await import("./pages/BrandPage")).BrandPage }) },
      { path: "products/:id", lazy: async () => ({ Component: (await import("./pages/ProductPage")).ProductPage }) },
      { path: "shelf", lazy: async () => ({ Component: (await import("./pages/ShelfPage")).ShelfPage }) },
      { path: "profile", lazy: async () => ({ Component: (await import("./pages/ProfilePage")).ProfilePage }) },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
