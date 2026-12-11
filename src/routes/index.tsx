import {createFileRoute} from "@tanstack/react-router";
import {useAuth}         from "../lib/auth";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const {user} = useAuth();
  return (
    <main className="hello">
      <h1>Hello, World<span>!</span></h1>
      <p>{user ? `Сайн байна уу, ${user.name || user.email}` : "Сайн байна уу"}</p>
    </main>
  );
}
