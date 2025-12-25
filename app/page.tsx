"use client";

import { useState } from "react";
import { apiOrThrow, setToken } from "@/lib/client";
import { Button, Card, Input, Page } from "./_components/ui";

type AuthResp = { user: { id: string; email: string }; token: string };

export default function Home() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("test@test.com");
  const [password, setPassword] = useState("123456");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    setErr("");
    setLoading(true);
    try {
      const path = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const data = await apiOrThrow<AuthResp>(path, {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setToken(data.token);
      window.location.href = "/dashboard";
    } catch (e: any) {
      setErr(e.message || "Error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Page>
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center">
        <Card className="w-full max-w-md p-6">
          <h1 className="text-2xl font-semibold tracking-tight">OTP Discord</h1>
          <p className="mt-1 text-sm text-neutral-600">
            {mode === "login" ? "Login untuk lanjut" : "Buat akun baru"}
          </p>

          <div className="mt-5 space-y-3">
            <Input
              placeholder="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              placeholder="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            {err && (
              <div className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-800">
                {err}
              </div>
            )}

            <Button className="w-full" variant="primary" onClick={submit} disabled={loading}>
              {loading ? "Processing..." : mode === "login" ? "Login" : "Register"}
            </Button>

            <Button
              className="w-full"
              variant="outline"
              onClick={() => setMode(mode === "login" ? "register" : "login")}
              disabled={loading}
            >
              {mode === "login"
                ? "Belum punya akun? Register"
                : "Sudah punya akun? Login"}
            </Button>
          </div>
        </Card>
      </div>
    </Page>
  );
}
