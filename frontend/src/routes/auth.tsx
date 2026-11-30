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

function AuthPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");
  const [devCode, setDevCode] = useState<string>();
  const [loading, setLoading] = useState(false);

  const handleRequest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const phoneNumber = String(new FormData(event.currentTarget).get("phone")).trim();
    setLoading(true);
    try {
      const result = await apiRequest<{ devCode?: string }>("/auth/request-otp", {
        method: "POST",
        json: { phone: phoneNumber },
      });
      setDevCode(result.devCode);
      setPhone(phoneNumber);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not send a code.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code")).trim();
    setLoading(true);
    try {
      const { user, token } = await apiRequest<{ user: User; token: string }>("/auth/verify-otp", {
        method: "POST",
        json: { phone, code },
      });
      login(user, token);
      await navigate({ to: user.role === "driver" ? "/driver" : "/book" });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Could not verify the code.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="mx-auto mt-20 max-w-md p-6">
      <h1 className="mb-4 text-xl font-semibold">Sign in to SwiftRide</h1>
      {!phone ? (
        <form onSubmit={handleRequest} className="space-y-4">
          <Label htmlFor="phone">Phone number with country code</Label>
          <Input id="phone" name="phone" type="tel" autoComplete="tel" required />
          <Button className="w-full" disabled={loading}>{loading ? "Sending…" : "Send code"}</Button>
        </form>
      ) : (
        <form onSubmit={handleVerify} className="space-y-4">
          <Label htmlFor="code">Verification code</Label>
          <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required />
          {devCode && <p className="text-sm text-muted-foreground">Local test code {devCode}</p>}
          <Button className="w-full" disabled={loading}>{loading ? "Verifying…" : "Verify"}</Button>
          <Button type="button" variant="ghost" className="w-full" disabled={loading} onClick={() => setPhone("")}>
            Use a different number or request a new code
          </Button>
        </form>
      )}
    </Card>
  );
}
