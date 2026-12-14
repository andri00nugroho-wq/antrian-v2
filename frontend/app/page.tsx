"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LoginScreen } from "@/components/login-screen";
import { LoadingState } from "@/components/ui";
import { api, clearAccessToken, getAccessToken, setAccessToken, setStoredUser } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import type { User } from "@/lib/types";

function roleHomePath(role: User["role"]): string {
  if (role === "superadmin") return "/superadmin";
  if (role === "admin") return "/admin";
  return "/loket";
}

export default function HomePage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      setChecking(false);
      return;
    }
    api.me()
      .then((user) => {
        if (!user.active) throw new Error("Akun Anda tidak aktif.");
        setStoredUser(user);
        router.replace(roleHomePath(user.role));
      })
      .catch(() => {
        clearAccessToken();
        setChecking(false);
      });
  }, [router]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!username.trim() || !pin) {
      setError("Masukkan username dan PIN Monitoring CS.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await api.staffLogin(username.trim(), pin);
      if (!result.user.active) throw new Error("Akun Anda tidak aktif. Hubungi administrator.");
      setAccessToken(result.access_token);
      setStoredUser(result.user);
      setPin("");
      router.replace(roleHomePath(result.user.role));
    } catch (loginError) {
      setError(errorMessage(loginError));
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-[#120729] px-4 text-white">
        <LoadingState label="Memeriksa sesi login..." />
      </main>
    );
  }

  return (
    <LoginScreen
      mode="portal"
      authMethod="monitor_cs"
      email={username}
      password={pin}
      error={error}
      submitting={submitting}
      onEmailChange={setUsername}
      onPasswordChange={setPin}
      onSubmit={submit}
    />
  );
}
