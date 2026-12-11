import {createFileRoute, Navigate} from "@tanstack/react-router";
import LoginPage                   from "../pages/LoginPage";
import {useAuth}                   from "../lib/auth";

export const Route = createFileRoute("/login")({
  component: Login,
});

function Login() {
  const {user} = useAuth();
  if (user) return <Navigate to="/" />;
  return <LoginPage />;
}
