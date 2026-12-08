"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Printer,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Layers,
  AlertCircle,
} from "lucide-react";

type LoginDepartment = "ALL" | "SUBLIMATION" | "TARP_STICKERS";

const DEPT_OPTIONS: { key: LoginDepartment; label: string; desc: string }[] = [
  {
    key: "ALL",
    label: "All / Admin",
    desc: "Full access to Master Dashboard, sales & expenses",
  },
  {
    key: "SUBLIMATION",
    label: "Sublimation",
    desc: "Jersey, DTF & sublimation production queue",
  },
  {
    key: "TARP_STICKERS",
    label: "Tarp/Stickers",
    desc: "Tarpaulin & sticker orders and billing",
  },
];

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [department, setDepartment] = useState<LoginDepartment>("ALL");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim() || !password.trim()) {
      setErrorMsg("Pakilagay ang iyong email o username at password.");
      return;
    }

    setIsSubmitting(true);

    try {
      // Palitan ito ng actual API/auth call mo
      await new Promise((resolve) => setTimeout(resolve, 600));

      if (rememberDevice && typeof window !== "undefined") {
        window.localStorage.setItem("woop_default_dept", department);
      }

      router.push("/");
      router.refresh();
    } catch {
      setErrorMsg("Hindi makapag-sign in sa ngayon. Subukan ulit.");
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-8 sm:px-6">
      <div className="mx-auto grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm lg:grid-cols-12">
        {/* Left Panel: WOOP PRINTS Brand & Shop Overview */}
        <div className="flex flex-col justify-between bg-slate-900 p-7 text-white sm:p-9 lg:col-span-5">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-slate-800 px-3 py-1 text-xs font-bold tracking-wider text-cyan-300 uppercase">
              <Printer className="h-3.5 w-3.5" />
              <span>WOOP PRINTS</span>
            </div>

            <h1 className="mt-5 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Print Shop Operations &amp; Order Portal
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              Mag-sign in para ma-manage ang active orders, production status,
              collected payments, at shop expenses.
            </p>

            <div className="mt-7 space-y-3 border-t border-slate-800 pt-6 text-xs text-slate-300">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 rounded-lg bg-slate-800 p-1.5 text-cyan-300">
                  <Layers className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-semibold text-white">
                    Sublimation &amp; DTF + Tarp/Stickers
                  </p>
                  <p className="text-slate-400">
                    Naka-segregate na monitoring per department at product
                    category.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="mt-0.5 rounded-lg bg-slate-800 p-1.5 text-emerald-400">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-semibold text-white">
                    Active Ledger &amp; Balance Tracking
                  </p>
                  <p className="text-slate-400">
                    Mabilis na makita ang gross sales, collected payments, at
                    remaining balance.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 rounded-2xl border border-slate-800 bg-slate-800/70 p-4 text-xs text-slate-300">
            <p className="font-semibold text-white">Staff / Cashier Tip</p>
            <p className="mt-1 text-slate-400">
              Piliin ang tamang department bago mag-sign in para naka-align agad
              ang view mo sa station mo.
            </p>
          </div>
        </div>

        {/* Right Panel: Login Form */}
        <div className="p-7 sm:p-10 lg:col-span-7">
          <div>
            <span className="text-xs font-semibold tracking-wider text-blue-600 uppercase">
              Account Sign In
            </span>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
              Welcome back
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            {/* Department Selection */}
            <div>
              <label className="block text-xs font-semibold tracking-wider text-slate-600 uppercase">
                Assigned Department
              </label>
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                {DEPT_OPTIONS.map((opt) => {
                  const active = department === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setDepartment(opt.key)}
                      className={`rounded-xl border p-3 text-left transition ${
                        active
                          ? "border-slate-900 bg-slate-900 text-white shadow-2xs"
                          : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-white"
                      }`}
                    >
                      <p className="text-xs font-bold">{opt.label}</p>
                      <p
                        className={`mt-0.5 line-clamp-2 text-[11px] leading-snug ${
                          active ? "text-slate-300" : "text-slate-500"
                        }`}
                      >
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Email / Username */}
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold tracking-wider text-slate-600 uppercase"
              >
                Email or Staff Username
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staff@woopprints.ph"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold tracking-wider text-slate-600 uppercase"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setErrorMsg(
                      "Kontakin ang shop admin para i-reset ang password mo."
                    )
                  }
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-11 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Remember Me */}
            <div className="flex items-center justify-between">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
                <input
                  type="checkbox"
                  checked={rememberDevice}
                  onChange={(e) => setRememberDevice(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span>Remember selected department on this device</span>
              </label>
            </div>

            {/* Error Alert */}
            {errorMsg && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-2xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>
                {isSubmitting ? "Signing in..." : "Sign In to WOOP PRINTS"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
            WOOP PRINTS Internal System · Need an account? Ask your manager or
            system admin.
          </p>
        </div>
      </div>
    </div>
  );
}