"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  KeyRound,
  LocateFixed,
  Lock,
  Mail,
  MessageSquare,
  ShieldCheck,
  Sprout,
  UserPlus,
} from "lucide-react";
import { apiRequest, FarmerProfile } from "@/lib/api";
import { AdminUserSession, useAuth } from "@/lib/auth-context";
import { CROPS, Lang, pickL10n } from "@/lib/i18n";

interface OtpResponse {
  sent: boolean;
  purpose: string;
  phone: string;
  email?: string | null;
  expiresInSeconds: number;
  channels: string[];
  deliveryMode: string;
  notice?: string;
}

export default function LoginPage() {
  const { setSession, setAdminSession, lang } = useAuth();
  const router = useRouter();
  const [accountRole, setAccountRole] = useState<"user" | "admin">("user");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loginView, setLoginView] = useState<"password" | "otp" | "forgot">("password");

  // Admin auth fields
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminNotifEmail, setAdminNotifEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  // OTP states (shared cleanly for OTP Login & Forgot Password inside Login)
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState<OtpResponse | null>(null);
  const [resendSec, setResendSec] = useState(0);
  const [newPassword, setNewPassword] = useState("");

  // Registration fields
  const [name, setName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [language, setLanguage] = useState<Lang>(lang);
  const [state, setState] = useState("Maharashtra");
  const [district, setDistrict] = useState("Pune");
  const [village, setVillage] = useState("");
  const [latitude, setLatitude] = useState(18.1517);
  const [longitude, setLongitude] = useState(74.5773);
  const [farmAreaAcres, setFarmAreaAcres] = useState(2.5);
  const [primaryCrop, setPrimaryCrop] = useState("onion");
  const [soilType, setSoilType] = useState("black_cotton");
  const [irrigationMethod, setIrrigationMethod] = useState("drip");
  const [sowingDate, setSowingDate] = useState("");

  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("role") === "admin") {
      setAccountRole("admin");
    }
  }, []);

  useEffect(() => {
    if (resendSec <= 0) return;
    const t = setTimeout(() => setResendSec((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendSec]);

  const switchRole = (next: "user" | "admin") => {
    setAccountRole(next);
    setLoginView("password");
    setError("");
    setSuccessMsg("");
    setOtp("");
    setOtpSent(null);
  };

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setLoading(true);
    try {
      const endpoint = mode === "register" ? "/api/auth/admin/register" : "/api/auth/admin/login";
      const payload =
        mode === "register"
          ? {
              name: adminName.trim(),
              email: adminEmail.trim().toLowerCase(),
              notificationEmail: adminNotifEmail.trim() || null,
              password: adminPassword,
            }
          : {
              email: adminEmail.trim().toLowerCase(),
              password: adminPassword,
            };
      const res = await apiRequest<{ token: string; admin: AdminUserSession }>(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setAdminSession(res.token, res.admin);
      router.push("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const switchTab = (next: "login" | "register") => {
    setMode(next);
    setLoginView("password");
    setError("");
    setSuccessMsg("");
    setOtp("");
    setOtpSent(null);
  };

  const switchLoginView = (next: "password" | "otp" | "forgot") => {
    setLoginView(next);
    setError("");
    setSuccessMsg("");
    setOtp("");
    setOtpSent(null);
  };

  const detectGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setLatitude(Number(pos.coords.latitude.toFixed(4)));
      setLongitude(Number(pos.coords.longitude.toFixed(4)));
    });
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; farmer: FarmerProfile }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      setSession(res.token, res.farmer);
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; farmer: FarmerProfile }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          phone: regPhone.trim(),
          email: regEmail.trim() || null,
          password: regPassword,
          language,
          state,
          district,
          village,
          latitude,
          longitude,
          farmAreaAcres,
          primaryCrop,
          soilType,
          irrigationMethod,
          sowingDate: sowingDate || null,
          notifySms: false,
          notifyEmail: true,
        }),
      });
      setSession(res.token, res.farmer);
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  const requestOtp = async (purpose: "LOGIN" | "RESET_PASSWORD", e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError("");
    setSuccessMsg("");
    setLoading(true);
    try {
      const endpoint =
        purpose === "RESET_PASSWORD" ? "/api/auth/forgot-password/request" : "/api/auth/otp/request";
      const res = await apiRequest<OtpResponse>(endpoint, {
        method: "POST",
        body: JSON.stringify({ identifier: identifier.trim(), purpose, lang }),
      });
      setOtpSent(res);
      setResendSec(30);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send OTP");
    } finally {
      setLoading(false);
    }
  };

  const verifyOtpLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; farmer: FarmerProfile }>("/api/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({ identifier: identifier.trim(), otp: otp.trim() }),
      });
      setSession(res.token, res.farmer);
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "OTP verification failed");
    } finally {
      setLoading(false);
    }
  };

  const resetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setLoading(true);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>("/api/auth/forgot-password/reset", {
        method: "POST",
        body: JSON.stringify({
          identifier: identifier.trim(),
          otp: otp.trim(),
          newPassword,
        }),
      });
      setSuccessMsg(res.message || "Password updated successfully.");
      setLoginView("password");
      setOtp("");
      setOtpSent(null);
      setNewPassword("");
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password reset failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-4xl items-stretch gap-5 py-4 lg:grid-cols-12">
      {/* Left Visual Showcase */}
      <div className="relative hidden overflow-hidden rounded-md border border-[#164028] bg-[#000000] lg:col-span-5 lg:block">
        <img
          src="/images/agro-drone.jpg"
          alt="Smart agriculture field monitoring"
          className="animate-ken-burns h-full w-full object-cover opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#000000] via-[#000000]/45 to-transparent" />
        <div className="absolute bottom-5 left-5 right-5 z-10 space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#19C765] bg-[#000000] px-2.5 py-1 text-xs font-bold text-[#A5F02F]">
            <Sprout className="h-3.5 w-3.5" />
            ShetiSutra Account
          </span>
          <h2 className="text-xl font-bold text-white">
            Smart Farm Profile, OTP Security &amp; Alerts
          </h2>
          <p className="text-xs leading-relaxed text-[#C4D6CA]">
            Register once with your 10-digit Mobile &amp; Email. Log in anytime using Password or OTP.
          </p>
        </div>
      </div>

      {/* Right Auth Card: Strictly 2 Options (Login | Register) */}
      <div className="card space-y-5 lg:col-span-7">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#A5F02F] text-[#000000]">
            {accountRole === "admin" ? <ShieldCheck className="h-5 w-5" /> : <Sprout className="h-5 w-5" />}
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#0D2414] dark:text-white">
              {accountRole === "admin"
                ? mode === "register"
                  ? pickL10n({ en: "Admin Register", hi: "एडमिन पंजीकरण", mr: "अॅडमिन नोंदणी" }, lang)
                  : pickL10n({ en: "Admin Login", hi: "एडमिन लॉगिन", mr: "अॅडमिन लॉगिन" }, lang)
                : mode === "register"
                  ? pickL10n({ en: "User Register", hi: "किसान पंजीकरण", mr: "शेतकरी नोंदणी" }, lang)
                  : loginView === "forgot"
                    ? pickL10n({ en: "Reset Password", hi: "पासवर्ड रीसेट", mr: "पासवर्ड बदला" }, lang)
                    : pickL10n({ en: "User Login", hi: "किसान लॉगिन", mr: "शेतकरी लॉगिन" }, lang)}
            </h1>
            <p className="text-xs text-[#4b6352] dark:text-[#8aa393]">
              {pickL10n(
                {
                  en: "Single active account per browser session",
                  hi: "प्रति ब्राउज़र एक ही खाता सक्रिय रहेगा",
                  mr: "एका ब्राउझरमध्ये एका वेळी एकच खाते सुरू राहील",
                },
                lang
              )}
            </p>
          </div>
        </div>

        {/* Account Type Selector: User or Admin */}
        <div className="grid grid-cols-2 gap-1 rounded-md border border-[#c8ded0] bg-[#f4f9f5] p-1 dark:border-[#164028] dark:bg-[#050805]">
          <button
            type="button"
            onClick={() => switchRole("user")}
            className={`rounded-sm py-2 text-xs font-bold transition ${
              accountRole === "user"
                ? "bg-[#19C765] text-[#000000]"
                : "text-[#36503e] hover:text-[#0D2414] dark:text-[#C4D6CA] dark:hover:text-white"
            }`}
          >
            {pickL10n({ en: "User", hi: "उपयोगकर्ता (किसान)", mr: "वापरकर्ता (शेतकरी)" }, lang)}
          </button>
          <button
            type="button"
            onClick={() => switchRole("admin")}
            className={`rounded-sm py-2 text-xs font-bold transition ${
              accountRole === "admin"
                ? "bg-[#19C765] text-[#000000]"
                : "text-[#36503e] hover:text-[#0D2414] dark:text-[#C4D6CA] dark:hover:text-white"
            }`}
          >
            {pickL10n({ en: "Admin", hi: "एडमिन", mr: "अॅडमिन" }, lang)}
          </button>
        </div>

        {/* Two Mode Tabs: Login & Register */}
        <div className="grid grid-cols-2 gap-1 rounded-md border border-[#c8ded0] bg-[#eef6f0] p-1 dark:border-[#164028] dark:bg-[#000000]">
          <button
            type="button"
            onClick={() => switchTab("login")}
            className={`rounded-sm py-2.5 text-xs font-bold transition ${
              mode === "login"
                ? "bg-[#A5F02F] text-[#000000]"
                : "text-[#36503e] hover:text-[#0D2414] dark:text-[#C4D6CA] dark:hover:text-white"
            }`}
          >
            {pickL10n({ en: "Login", hi: "लॉगिन", mr: "लॉगिन" }, lang)}
          </button>
          <button
            type="button"
            onClick={() => switchTab("register")}
            className={`rounded-sm py-2.5 text-xs font-bold transition ${
              mode === "register"
                ? "bg-[#A5F02F] text-[#000000]"
                : "text-[#36503e] hover:text-[#0D2414] dark:text-[#C4D6CA] dark:hover:text-white"
            }`}
          >
            {pickL10n({ en: "Register", hi: "रजिस्टर", mr: "नोंदणी" }, lang)}
          </button>
        </div>

        {error && (
          <div className="rounded-sm border border-rose-400 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-500/50 dark:bg-rose-950/40 dark:text-rose-200">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="rounded-sm border border-[#19C765] bg-[#eef6f0] px-3.5 py-2.5 text-xs font-semibold text-[#15803d] dark:bg-[#08150D] dark:text-[#A5F02F]">
            {successMsg}
          </div>
        )}

        {/* ADMIN PANEL FORM */}
        {accountRole === "admin" && (
          <form onSubmit={handleAdminAuth} className="space-y-3.5">
            {mode === "register" && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">
                  Full Name *
                </label>
                <input
                  className="input"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  placeholder="Enter your full name"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">
                Email *
              </label>
              <input
                type="email"
                className="input"
                required
                autoComplete="email"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="Enter your email"
              />
            </div>

            {mode === "register" && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">
                  Alert Inbox Email
                </label>
                <input
                  type="email"
                  className="input"
                  value={adminNotifEmail}
                  onChange={(e) => setAdminNotifEmail(e.target.value)}
                  placeholder="Email for account alerts"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">
                Password *
              </label>
              <input
                type="password"
                className="input"
                required
                minLength={6}
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder={mode === "register" ? "Minimum 6 characters" : "Enter your password"}
              />
            </div>

            <button type="submit" disabled={loading} className="btn-lime w-full">
              {mode === "register" ? <UserPlus className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              {loading
                ? mode === "register"
                  ? "Creating Admin Account..."
                  : "Signing in..."
                : mode === "register"
                  ? "Register Admin"
                  : "Login as Admin"}
            </button>
          </form>
        )}

        {/* TAB 1: USER LOGIN (Password default, with clean inline OTP & Forgot Password toggles) */}
        {accountRole === "user" && mode === "login" && loginView === "password" && (
          <form onSubmit={handlePasswordLogin} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">
                10-Digit Mobile Number or Email
              </label>
              <input
                className="input"
                required
                autoComplete="tel"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Enter registered 10-digit mobile or email"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">Password</label>
                <button
                  type="button"
                  onClick={() => switchLoginView("forgot")}
                  className="text-xs font-bold text-[#15803d] hover:underline dark:text-[#A5F02F]"
                >
                  Forgot Password?
                </button>
              </div>
              <input
                type="password"
                className="input"
                required
                minLength={6}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
            </div>

            <button type="submit" disabled={loading} className="btn-lime w-full">
              <Lock className="h-4 w-4" />
              {loading ? "Logging in..." : "Login"}
            </button>

            <div className="pt-1 text-center">
              <button
                type="button"
                onClick={() => switchLoginView("otp")}
                className="text-xs font-semibold text-[#15803d] hover:underline dark:text-[#19C765]"
              >
                Or login with 6-digit OTP
              </button>
            </div>
          </form>
        )}

        {accountRole === "user" && mode === "login" && loginView === "otp" && (
          !otpSent ? (
            <form onSubmit={(e) => requestOtp("LOGIN", e)} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">
                  10-Digit Mobile Number or Email
                </label>
                <input
                  className="input"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter registered mobile or email"
                />
              </div>

              <button type="submit" disabled={loading} className="btn-lime w-full">
                <MessageSquare className="h-4 w-4" />
                {loading ? "Sending OTP..." : "Send 6-Digit OTP"}
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => switchLoginView("password")}
                  className="text-xs font-semibold text-[#4b6352] hover:underline dark:text-[#C4D6CA]"
                >
                  ← Back to Password Login
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={verifyOtpLogin} className="space-y-3.5">
              <div className="rounded-sm border border-[#c8ded0] bg-[#eef6f0] p-3 text-xs text-[#0D2414] dark:border-[#164028] dark:bg-[#000000] dark:text-[#C4D6CA]">
                <div className="font-bold text-[#15803d] dark:text-[#A5F02F]">
                  OTP sent to {otpSent.email ? otpSent.email : otpSent.phone}
                </div>
                <div className="mt-0.5 text-[11px]">{otpSent.channels.join(" • ")}</div>
                {otpSent.notice && (
                  <div className="mt-1 text-[11px] text-amber-400">{otpSent.notice}</div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">
                  Enter 6-Digit OTP
                </label>
                <input
                  className="input text-center font-mono text-base tracking-widest"
                  required
                  pattern="\d{6}"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="6-digit OTP"
                />
              </div>

              <button type="submit" disabled={loading} className="btn-lime w-full">
                <ShieldCheck className="h-4 w-4" />
                {loading ? "Verifying..." : "Verify & Login"}
              </button>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => switchLoginView("password")}
                  className="font-semibold text-[#4b6352] hover:underline dark:text-[#C4D6CA]"
                >
                  ← Back to Password
                </button>
                <button
                  type="button"
                  disabled={resendSec > 0 || loading}
                  onClick={() => requestOtp("LOGIN")}
                  className="font-bold text-[#15803d] disabled:opacity-50 dark:text-[#A5F02F]"
                >
                  {resendSec > 0 ? `Resend in ${resendSec}s` : "Resend OTP"}
                </button>
              </div>
            </form>
          )
        )}

        {accountRole === "user" && mode === "login" && loginView === "forgot" && (
          !otpSent ? (
            <form onSubmit={(e) => requestOtp("RESET_PASSWORD", e)} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">
                  Registered Mobile Number or Email
                </label>
                <input
                  className="input"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter your registered mobile or email"
                />
              </div>

              <button type="submit" disabled={loading} className="btn-lime w-full">
                <KeyRound className="h-4 w-4" />
                {loading ? "Sending Reset OTP..." : "Send Reset OTP"}
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => switchLoginView("password")}
                  className="text-xs font-semibold text-[#4b6352] hover:underline dark:text-[#C4D6CA]"
                >
                  ← Back to Password Login
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={resetPasswordSubmit} className="space-y-3.5">
              <div className="rounded-sm border border-[#c8ded0] bg-[#eef6f0] p-3 text-xs text-[#0D2414] dark:border-[#164028] dark:bg-[#000000] dark:text-[#C4D6CA]">
                <div className="font-bold text-[#15803d] dark:text-[#A5F02F]">
                  Reset OTP sent to {otpSent.email ? otpSent.email : otpSent.phone}
                </div>
                <div className="mt-0.5 text-[11px]">{otpSent.channels.join(" • ")}</div>
                {otpSent.notice && (
                  <div className="mt-1 text-[11px] text-amber-400">{otpSent.notice}</div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">6-Digit Reset OTP</label>
                <input
                  className="input text-center font-mono text-base tracking-widest"
                  required
                  pattern="\d{6}"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="6-digit OTP"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">New Password (min 6 chars)</label>
                <input
                  type="password"
                  className="input"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                />
              </div>

              <button type="submit" disabled={loading} className="btn-lime w-full">
                <KeyRound className="h-4 w-4" />
                {loading ? "Updating..." : "Update Password"}
              </button>

              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => switchLoginView("password")}
                  className="text-xs font-semibold text-[#4b6352] hover:underline dark:text-[#C4D6CA]"
                >
                  ← Back to Login
                </button>
              </div>
            </form>
          )
        )}

        {/* TAB 2: REGISTER */}
        {accountRole === "user" && mode === "register" && (
          <form onSubmit={handleRegister} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">Full Name *</label>
                <input className="input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">10-Digit Mobile *</label>
                <input
                  className="input"
                  required
                  pattern="\d{10}"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value.replace(/\D/g, "").slice(-10))}
                  placeholder="10-digit mobile (e.g. 9876501234)"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">Email Address</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5e7866]" />
                  <input type="email" className="input pl-9" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} placeholder="you@example.com" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">Password (min 6 chars) *</label>
                <input type="password" className="input" required minLength={6} autoComplete="new-password" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} placeholder="Create password" />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <select className="input" value={language} onChange={(e) => setLanguage(e.target.value as Lang)}>
                <option value="mr">मराठी</option>
                <option value="hi">हिन्दी</option>
                <option value="en">English</option>
              </select>
              <select className="input" value={primaryCrop} onChange={(e) => setPrimaryCrop(e.target.value)}>
                {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
              </select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <select className="input" value={soilType} onChange={(e) => setSoilType(e.target.value)}>
                <option value="black_cotton">Black Cotton Soil</option>
                <option value="loam">Loam Soil</option>
                <option value="clay">Clay Soil</option>
                <option value="sandy">Sandy Soil</option>
                <option value="red">Red Soil</option>
              </select>
              <select className="input" value={irrigationMethod} onChange={(e) => setIrrigationMethod(e.target.value)}>
                <option value="drip">Drip Irrigation</option>
                <option value="sprinkler">Sprinkler</option>
                <option value="flood">Flood / Furrow</option>
                <option value="rainfed">Rainfed</option>
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <input className="input" value={state} onChange={(e) => setState(e.target.value)} placeholder="State" />
              <input className="input" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="District" />
              <input className="input" value={village} onChange={(e) => setVillage(e.target.value)} placeholder="Village" />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <input type="number" step="0.1" className="input" value={farmAreaAcres} onChange={(e) => setFarmAreaAcres(Number(e.target.value))} placeholder="Acres" />
              <input type="date" className="input col-span-2" value={sowingDate} onChange={(e) => setSowingDate(e.target.value)} />
            </div>

            <button type="button" onClick={detectGps} className="btn-secondary min-h-0 w-full py-2 text-xs">
              <LocateFixed className="h-3.5 w-3.5" />
              Detect Farm GPS ({latitude}, {longitude})
            </button>

            <button type="submit" disabled={loading} className="btn-lime w-full">
              <UserPlus className="h-4 w-4" />
              {loading ? "Saving..." : "Register"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
