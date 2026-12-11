import {useAuth}                  from "../lib/auth";
import {useMaestroSignin}         from "../lib/maestro-signin";
import {useState, type FormEvent} from "react";

// «Maestro-ээр нэвтрэх» comes FIRST: the app's owner and staff come that
// way and are its admins at once. The e-mail form is for the app's own
// ordinary users (customers) — an admin panel or an internal system with
// no such users drops the form and keeps only the button.
export default function LoginPage() {
  const {login, register} = useAuth();
  const maestro           = useMaestroSignin();
  const [mode, setMode]         = useState<"login" | "register">("login");
  const [name, setName]         = useState("");
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [error, setError]       = useState("");
  const [busy, setBusy]         = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "login") await login(email, password);
      else await register(email, password, name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Алдаа гарлаа");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth">
      <div className="auth-card">
      <h1>{mode === "login" ? "Нэвтрэх" : "Бүртгүүлэх"}</h1>
      {maestro.available && (
        <>
          <a className="btn btn-primary" href={maestro.href} onClick={maestro.onClick}>
            Maestro-ээр нэвтрэх
          </a>
          <div className="divider">эсвэл имэйлээр</div>
        </>
      )}
      {maestro.error && <p className="error" role="alert">{maestro.error}</p>}
      <form onSubmit={onSubmit}>
        {mode === "register" && (
          <label>
            Нэр
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
        )}
        <label>
          Имэйл
          <input
            type         = "email"
            value        = {email}
            autoComplete = "username"
            onChange     = {(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label>
          Нууц үг
          <input
            type         = "password"
            value        = {password}
            autoComplete = {mode === "login"
              ? "current-password" : "new-password"}
            onChange     = {(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className={maestro.available ? "btn" : "btn btn-primary"} type="submit" disabled={busy}>
          {mode === "login" ? "Нэвтрэх" : "Бүртгүүлэх"}
        </button>
        <button
          className = "btn-link"
          type    = "button"
          onClick = {() => setMode(mode === "login" ? "register" : "login")}
        >
          {mode === "login" ? "Бүртгэл үүсгэх" : "Бүртгэлтэй юу? Нэвтрэх"}
        </button>
      </form>
      </div>
    </main>
  );
}
