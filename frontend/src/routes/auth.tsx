import { useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAuth, type User } from "@/contexts/AuthContext";
import { apiRequest, ApiError } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export const Route = createFileRoute("/auth")({ component: AuthPage });

type Mode = "signin" | "signup" | "legacy";
type Session = { user: User; token: string };

function AuthPage() {
  const { user, loading: restoring, login } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [phone, setPhone] = useState("");
  const [devCode, setDevCode] = useState<string>();
  const [busy, setBusy] = useState(false);
  const linking = Boolean(user && !user.loginEmail && user.phone);

  async function finish(session: Session) {
    login(session.user, session.token);
    await navigate({ to: session.user.role === "driver" ? "/driver" : "/book" });
  }

  const handleEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const password = String(form.get("password"));
    if (new TextEncoder().encode(password).length > 72) {
      toast.error("Password must be at most 72 bytes.");
      return;
    }
    const registering = !linking && mode === "signup";
    setBusy(true);
    try {
      const session = await apiRequest<Session>(
        linking ? "/auth/link-email" : registering ? "/auth/register" : "/auth/login",
        {
          method: "POST",
          json: { email, password, ...(registering ? { name: String(form.get("name")).trim() } : {}) },
        },
      );
      await finish(session);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not sign in. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const handleLegacy = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      if (!phone) {
        const number = String(form.get("phone")).trim();
        const result = await apiRequest<{ devCode?: string }>("/auth/request-otp", {
          method: "POST",
          json: { phone: number },
        });
        setDevCode(result.devCode);
        setPhone(number);
      } else {
        const session = await apiRequest<Session>("/auth/verify-otp", {
          method: "POST",
          json: { phone, code: String(form.get("code")).trim() },
        });
        // Stay on this page to set up email without losing the old account.
        login(session.user, session.token);
        setMode("signin");
        setPhone("");
      }
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not verify your phone.");
    } finally {
      setBusy(false);
    }
  };

  const changeMode = (next: Mode) => {
    setMode(next);
    setPhone("");
    setDevCode(undefined);
  };

  const title = linking ? "Set up email sign-in" : mode === "signup" ? "Create your account" : "Sign in to SwiftRide";
  return (
    <Card className="mx-auto mt-20 max-w-md p-6">
      <h1 className="mb-4 text-xl font-semibold">{title}</h1>
      {restoring ? (
        <p role="status" className="text-sm text-muted-foreground">Restoring session…</p>
      ) : user?.loginEmail ? (
        <Button className="w-full" onClick={() => navigate({ to: user.role === "driver" ? "/driver" : "/book" })}>
          Continue to SwiftRide
        </Button>
      ) : mode === "legacy" && !linking ? (
        <form onSubmit={handleLegacy} className="space-y-4">
          <p className="text-sm text-muted-foreground">For existing phone accounts only. Verify once to keep your account and switch to email.</p>
          {!phone ? (
            <div className="space-y-2">
              <Label htmlFor="phone">Phone number with country code</Label>
              <Input id="phone" name="phone" type="tel" autoComplete="tel" required />
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="code">Verification code</Label>
              <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required />
              {devCode && <p className="text-sm text-muted-foreground">Local test code {devCode}</p>}
            </div>
          )}
          <Button className="w-full" disabled={busy}>{busy ? "Please wait…" : phone ? "Verify" : "Send code"}</Button>
          {phone && <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={() => { setPhone(""); setDevCode(undefined); }}>Use a different number or resend</Button>}
          <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={() => changeMode("signin")}>Back to email sign-in</Button>
        </form>
      ) : (
        <>
          {linking && <p className="mb-4 text-sm text-muted-foreground">Keep your existing rides and account by adding email and a password.</p>}
          <form key={linking ? "link" : mode} onSubmit={handleEmail} className="space-y-4">
            {!linking && mode === "signup" && <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" autoComplete="name" maxLength={80} required />
            </div>}
            <div className="space-y-2">
              <Label htmlFor="email">Email address</Label>
              <Input id="email" name="email" type="email" autoComplete="email" maxLength={200} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" name="password" type="password" autoComplete={linking || mode === "signup" ? "new-password" : "current-password"} minLength={12} maxLength={72} required />
              {(linking || mode === "signup") && <p className="text-xs text-muted-foreground">Use at least 12 characters. No email or SMS code is sent.</p>}
            </div>
            <Button className="w-full" disabled={busy}>{busy ? "Please wait…" : linking ? "Save email sign-in" : mode === "signup" ? "Create account" : "Sign in"}</Button>
          </form>
          {!linking && (
            <>
              <Button type="button" variant="ghost" className="mt-3 w-full" disabled={busy} onClick={() => changeMode(mode === "signup" ? "signin" : "signup")}>
                {mode === "signup" ? "Already have an account? Sign in" : "New to SwiftRide? Create an account"}
              </Button>
              <Button type="button" variant="ghost" className="w-full text-xs" disabled={busy} onClick={() => changeMode("legacy")}>Switch an existing phone account to email</Button>
            </>
          )}
        </>
      )}
    </Card>
  );
}
