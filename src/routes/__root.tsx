import type {ReactNode}   from "react";
import type {QueryClient} from "@tanstack/react-query";
import css                from "../styles/app.css?url";
import {AuthProvider, useAuth} from "../lib/auth";
import {
  HeadContent, Link, Outlet, Scripts, createRootRouteWithContext,
  useRouterState,
} from "@tanstack/react-router";

// ssr: false — the page is drawn in the browser. The server only answers
// server functions, so production stays light and nothing renders twice.
export const Route = createRootRouteWithContext<{queryClient: QueryClient}>()({
  ssr               : false,
  head              : () => ({
    meta  : [
      {charSet: "utf-8"},
      {name: "viewport", content: "width=device-width, initial-scale=1"},
      {title: "Hello World"},
    ],
    links : [{rel: "stylesheet", href: css}],
  }),
  shellComponent    : Document,
  component         : () => <AuthProvider><Shell /></AuthProvider>,
  notFoundComponent : () => (
    <main className="center">
      <p>Хуудас олдсонгүй · <Link to="/">Нүүр</Link></p>
    </main>
  ),
});

function Document({children}: {children: ReactNode}) {
  return (
    <html lang="mn">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function Shell() {
  const {user, loading, logout} = useAuth();
  const path = useRouterState({select: (st) => st.location.pathname});
  if (loading) return <p className="center">Ачааллаж байна…</p>;
  return (
    <>
      <header className="top">
        <Link to="/" className="brand">hello</Link>
        <div className="top-side">
          {user ? (
            <>
              <span>{user.name || user.email}</span>
              <button className="btn" onClick={() => void logout()}>Гарах</button>
            </>
          ) : path !== "/login" && (
            <Link to="/login" className="btn">Нэвтрэх</Link>
          )}
        </div>
      </header>
      <Outlet />
    </>
  );
}
