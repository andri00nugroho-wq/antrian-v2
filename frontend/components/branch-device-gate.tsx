"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { LoginScreen } from "@/components/login-screen";
import { Alert, Button, LoadingState } from "@/components/ui";
import { api, clearAccessToken, getAccessToken, setAccessToken, setStoredUser } from "@/lib/api";
import { errorMessage } from "@/lib/format";
import type { User } from "@/lib/types";

type BranchDeviceGateProps = {
  label: string;
  children: (ctx: { session: User; branchCode: string; onLogout: () => void }) => ReactNode;
};

export function BranchDeviceGate({ label, children }: BranchDeviceGateProps) {
  const [session, setSession] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [branchCode, setBranchCode] = useState<string>("PUSAT");
  const [branchReady, setBranchReady] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  useEffect(() => {
    const storedToken = getAccessToken();
    if (!storedToken) {
      setChecking(false);
      return;
    }
    setToken(storedToken);
    api
      .me()
      .then((user) => {
        if (!user.active) throw new Error("Akun Anda tidak aktif. Hubungi administrator.");
        setSession(user);
        setStoredUser(user);
      })
      .catch(() => clearAccessToken())
      .finally(() => setChecking(false));
  }, []);

  const logout = useCallback(() => {
    clearAccessToken();
    setSession(null);
    setToken(null);
    setBranchReady(false);
  }, []);

  useEffect(() => {
    const onExpired = () => logout();
    window.addEventListener("antrian:auth-expired", onExpired);
    return () => window.removeEventListener("antrian:auth-expired", onExpired);
  }, [logout]);

  useEffect(() => {
    if (!session) return;
    const syncBranch = () => {
      const params = new URLSearchParams(window.location.search);
      const requested = params.get("branch")?.trim().toUpperCase() || "";
      if (session.role === "superadmin") {
        setBranchCode(requested || "PUSAT");
        setBranchReady(true);
        return;
      }
      const assigned = session.branch?.code?.trim().toUpperCase() || "";
      if (assigned && requested && requested !== assigned) {
        params.set("branch", assigned);
        const nextUrl = `${window.location.pathname}?${params.toString()}${window.location.hash}`;
        window.history.replaceState(null, "", nextUrl);
      }
      setBranchCode(assigned);
      setBranchReady(true);
    };
    syncBranch();
    window.addEventListener("popstate", syncBranch);
    return () => window.removeEventListener("popstate", syncBranch);
  }, [session]);

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setLoginError("Masukkan email dan kata sandi.");
      return;
    }
    setSubmitting(true);
    setLoginError(null);
    try {
      const result = await api.login(email.trim(), password);
      if (!result.user.active) throw new Error("Akun Anda tidak aktif. Hubungi administrator.");
      setAccessToken(result.access_token);
      setStoredUser(result.user);
      setToken(result.access_token);
      setSession(result.user);
    } catch (failure) {
      setLoginError(errorMessage(failure));
    } finally {
      setSubmitting(false);
    }
  };

  if (checking) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f6f6ff] px-4">
        <LoadingState label={`Memeriksa sesi ${label}...`} />
      </div>
    );
  }

  if (!session || !token) {
    return (
      <LoginScreen
        mode="portal"
        email={email}
        password={password}
        error={loginError}
        submitting={submitting}
        onEmailChange={setEmail}
        onPasswordChange={setPassword}
        onSubmit={handleLogin}
      />
    );
  }

  if (!branchReady) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f6f6ff] px-4">
        <LoadingState label={`Menyiapkan cabang ${label}...`} />
      </div>
    );
  }

  if (session.role !== "superadmin" && !branchCode) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#f6f6ff] px-4">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-line bg-white p-6 shadow-sm">
          <Alert tone="danger" title="Cabang belum ditugaskan">
            Akun Anda belum terhubung ke cabang mana pun. Hubungi administrator untuk membuka akses {label}.
          </Alert>
          <Button type="button" variant="outline" onClick={logout} className="w-full">
            Keluar
          </Button>
        </div>
      </div>
    );
  }

  return <>{children({ session, branchCode, onLogout: logout })}</>;
}
