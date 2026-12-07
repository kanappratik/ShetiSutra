"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Sprout,
  Trash2,
  UserCheck,
  XCircle,
} from "lucide-react";
import { FarmerDoc, FarmerProfile, getApiBase } from "@/lib/api";

interface AdminUser {
  id: number;
  name: string;
  email: string;
  notificationEmail?: string | null;
}

interface AdminFarmer extends FarmerProfile {
  docCount?: number;
}

interface DeleteAuditResponse {
  deleted: boolean;
  deletedUser: { id: number; name: string; phone: string; email?: string | null };
  adminEmailTarget?: string | null;
  adminEmailNotified: boolean;
  adminEmailStatus: string;
  providerInfo?: string | null;
}

const ADMIN_TOKEN_KEY = "shetisutra_admin_token";
const ADMIN_USER_KEY = "shetisutra_admin_user";

async function adminApi<T>(path: string, token: string | null, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const resp = await fetch(`${getApiBase()}${path}`, { ...init, headers });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(String(data.error || data.message || `Request failed (${resp.status})`));
  }
  return data as T;
}

export default function AdminPortalPage() {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [auditEmail, setAuditEmail] = useState<string | null>(null);

  // Separate Admin Login / Register state
  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [regName, setRegName] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [notifEmailInput, setNotifEmailInput] = useState("kanappratik@gmail.com");
  const [passwordInput, setPasswordInput] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  // Registered Farmers directory & data verification / removal
  const [users, setUsers] = useState<AdminFarmer[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [userDocs, setUserDocs] = useState<FarmerDoc[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<"all" | "pending" | "verified">("all");
  const [verifyNote, setVerifyNote] = useState("");
  const [removeReason, setRemoveReason] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastDeleteAudit, setLastDeleteAudit] = useState<DeleteAuditResponse | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedTok = localStorage.getItem(ADMIN_TOKEN_KEY);
    const savedUsr = localStorage.getItem(ADMIN_USER_KEY);
    if (savedTok) setAdminToken(savedTok);
    if (savedUsr) {
      try {
        setAdminUser(JSON.parse(savedUsr) as AdminUser);
      } catch {
        // Ignore malformed cache
      }
    }
  }, []);

  const saveAdminSession = (tok: string, usr: AdminUser) => {
    setAdminToken(tok);
    setAdminUser(usr);
    if (typeof window !== "undefined") {
      localStorage.setItem(ADMIN_TOKEN_KEY, tok);
      localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(usr));
    }
  };

  const signOutAdmin = () => {
    setAdminToken(null);
    setAdminUser(null);
    setUsers([]);
    setSelectedId(null);
    setNotice(null);
    setError(null);
    if (typeof window !== "undefined") {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
      localStorage.removeItem(ADMIN_USER_KEY);
    }
  };

  const loadAdminUsers = async (tok = adminToken) => {
    if (!tok) return;
    setLoading(true);
    setError(null);
    try {
      const st = await adminApi<{ isAdmin: boolean; admin?: AdminUser; auditEmail?: string }>(
        "/api/auth/admin/status",
        tok
      );
      if (!st.isAdmin) {
        signOutAdmin();
        setError("Session expired. Please sign in with your @shetisutra.com Admin account.");
        return;
      }
      if (st.admin) setAdminUser(st.admin);
      setAuditEmail(st.auditEmail || st.admin?.notificationEmail || null);

      const list = await adminApi<AdminFarmer[]>("/api/auth/admin/farmers", tok);
      setUsers(list || []);
      if (list && list.length > 0) {
        const keep = selectedId && list.some((u) => u.id === selectedId) ? selectedId : list[0].id;
        setSelectedId(keep);
      } else {
        setSelectedId(null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load admin console.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (adminToken) {
      void loadAdminUsers(adminToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminToken]);

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const cleanEmail = emailInput.trim().toLowerCase();
    if (!cleanEmail.endsWith("@shetisutra.com")) {
      setError("Admin email must end with @shetisutra.com (e.g. pratik@shetisutra.com).");
      return;
    }
    setAuthBusy(true);
    try {
      const endpoint = authTab === "register" ? "/api/auth/admin/register" : "/api/auth/admin/login";
      const payload =
        authTab === "register"
          ? {
              name: regName.trim(),
              email: cleanEmail,
              notificationEmail: notifEmailInput.trim() || null,
              password: passwordInput,
            }
          : { email: cleanEmail, password: passwordInput };
      const res = await adminApi<{ token: string; admin: AdminUser }>(endpoint, null, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      saveAdminSession(res.token, res.admin);
      setPasswordInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Admin authentication failed.");
    } finally {
      setAuthBusy(false);
    }
  };

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedId) || null,
    [users, selectedId]
  );

  useEffect(() => {
    if (!selectedUser || !adminToken) {
      setUserDocs([]);
      return;
    }
    setVerifyNote(selectedUser.verificationNote || "");
    setConfirmDeleteId(null);
    setRemoveReason("");
    setDocsLoading(true);
    adminApi<FarmerDoc[]>(`/api/auth/admin/farmers/${selectedUser.id}/documents`, adminToken)
      .then((docs) => setUserDocs(docs || []))
      .catch(() => setUserDocs([]))
      .finally(() => setDocsLoading(false));
  }, [selectedUser?.id, adminToken]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (filterMode === "verified" && !u.dataVerified) return false;
      if (filterMode === "pending" && u.dataVerified) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.phone.includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        (u.district || "").toLowerCase().includes(q) ||
        (u.primaryCrop || "").toLowerCase().includes(q)
      );
    });
  }, [users, search, filterMode]);

  const toggleVerification = async (verified: boolean) => {
    if (!selectedUser || !adminToken) return;
    setBusyAction(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await adminApi<AdminFarmer>(
        `/api/auth/admin/farmers/${selectedUser.id}/verify`,
        adminToken,
        {
          method: "POST",
          body: JSON.stringify({ verified, note: verifyNote.trim() || null }),
        }
      );
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)));
      setNotice(
        verified
          ? `Verified user #${updated.id} (${updated.name}).`
          : `Verification revoked for user #${updated.id} (${updated.name}).`
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update verification.");
    } finally {
      setBusyAction(false);
    }
  };

  const removeSelectedUser = async () => {
    if (!selectedUser || !adminToken) return;
    if (confirmDeleteId !== selectedUser.id) {
      setConfirmDeleteId(selectedUser.id);
      return;
    }
    setBusyAction(true);
    setError(null);
    setNotice(null);
    setLastDeleteAudit(null);
    try {
      const qs = removeReason.trim() ? `?reason=${encodeURIComponent(removeReason.trim())}` : "";
      const res = await adminApi<DeleteAuditResponse>(
        `/api/auth/admin/farmers/${selectedUser.id}${qs}`,
        adminToken,
        { method: "DELETE" }
      );
      setLastDeleteAudit(res);
      setNotice(
        `User ${res.deletedUser.name} (#${res.deletedUser.id}) deleted. Audit email status: ${res.adminEmailStatus} (${res.adminEmailTarget || "no inbox configured"}).`
      );
      setUsers((prev) => prev.filter((u) => u.id !== selectedUser.id));
      setSelectedId(null);
      setConfirmDeleteId(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to remove user.");
    } finally {
      setBusyAction(false);
    }
  };

  // Dedicated Admin Register / Login Gate (name@shetisutra.com + password)
  if (!adminToken || !adminUser) {
    return (
      <div className="mx-auto max-w-md py-6">
        <div className="card space-y-5 p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-md bg-[#A5F02F] text-[#000000]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-[#0D2414] dark:text-white">
                ShetiSutra Admin Portal
              </h1>
              <p className="text-xs text-[#4F6B57] dark:text-[#8aa393]">
                Dedicated <code className="text-[#19C765]">person@shetisutra.com</code> Access • User Data Verification &amp; Removal
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-md border border-[#c8ded0] bg-[#eef6f0] p-1 dark:border-[#164028] dark:bg-[#000000]">
            <button
              type="button"
              onClick={() => {
                setAuthTab("login");
                setError(null);
              }}
              className={`rounded-sm py-2 text-xs font-bold transition ${
                authTab === "login"
                  ? "bg-[#A5F02F] text-[#000000]"
                  : "text-[#36503e] hover:text-[#0D2414] dark:text-[#C4D6CA] dark:hover:text-white"
              }`}
            >
              Admin Login
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab("register");
                setError(null);
              }}
              className={`rounded-sm py-2 text-xs font-bold transition ${
                authTab === "register"
                  ? "bg-[#A5F02F] text-[#000000]"
                  : "text-[#36503e] hover:text-[#0D2414] dark:text-[#C4D6CA] dark:hover:text-white"
              }`}
            >
              Admin Register
            </button>
          </div>

          {error && (
            <div className="rounded-sm border border-rose-400 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-500/50 dark:bg-rose-950/40 dark:text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleAdminAuth} className="space-y-3.5">
            {authTab === "register" && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">
                  Admin Full Name
                </label>
                <input
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="e.g. Pratik Kanap"
                  className="input"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">
                Admin ID (<code className="text-[#19C765]">name@shetisutra.com</code>)
              </label>
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="pratik@shetisutra.com"
                className="input"
              />
            </div>

            {authTab === "register" && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">
                  Admin Personal Inbox (For User Deletion Audit Emails)
                </label>
                <input
                  type="email"
                  required
                  value={notifEmailInput}
                  onChange={(e) => setNotifEmailInput(e.target.value)}
                  placeholder="kanappratik@gmail.com"
                  className="input"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Enter admin password"
                className="input"
              />
            </div>

            <button type="submit" disabled={authBusy} className="btn-lime w-full">
              <Lock className="h-4 w-4" />
              {authBusy
                ? "Authenticating..."
                : authTab === "register"
                  ? "Register Admin & Open Console"
                  : "Login to Admin Console"}
            </button>
          </form>

          <div className="border-t border-[#c8ded0] pt-3 text-center text-xs dark:border-[#164028]">
            <Link href="/login" className="font-semibold text-[#15803d] hover:underline dark:text-[#19C765]">
              ← Back to Farmer Login / Register
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const verifiedCount = users.filter((u) => u.dataVerified).length;
  const pendingCount = users.length - verifiedCount;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#19C765]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin: {adminUser.name} ({adminUser.email})
          </span>
          <h1 className="text-2xl font-extrabold text-[#0D2414] dark:text-white">
            Registered Users Management
          </h1>
          <p className="text-xs text-[#4F6B57] dark:text-[#98B4A0]">
            Verify user profile/document data or remove accounts. Every removal automatically emails an audit report to Admin&apos;s inbox:{" "}
            <strong className="text-[#15803d] dark:text-[#A5F02F]">{auditEmail || "Configured SMTP"}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadAdminUsers(adminToken)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-sm border border-[#19C765]/40 bg-[#f0f7f2] px-3 py-2 text-xs font-bold text-[#0D2414] hover:border-[#19C765] dark:bg-[#07180d] dark:text-[#A5F02F]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh Users
          </button>
          <button
            type="button"
            onClick={signOutAdmin}
            className="inline-flex items-center gap-1.5 rounded-sm border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-500 hover:bg-rose-500/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            Admin Logout
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-3 gap-3 text-xs">
        <div className="card p-3.5">
          <div className="text-[11px] font-bold uppercase text-[#789582]">Total Registered Users</div>
          <div className="mt-1 text-xl font-black text-[#0D2414] dark:text-white">{users.length}</div>
        </div>
        <div className="card p-3.5">
          <div className="text-[11px] font-bold uppercase text-[#19C765]">Data Verified</div>
          <div className="mt-1 text-xl font-black text-[#15803d] dark:text-[#A5F02F]">{verifiedCount}</div>
        </div>
        <div className="card p-3.5">
          <div className="text-[11px] font-bold uppercase text-amber-500">Pending Review</div>
          <div className="mt-1 text-xl font-black text-amber-600 dark:text-amber-400">{pendingCount}</div>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-red-500/40 bg-red-500/10 p-3 text-xs font-semibold text-red-600 dark:text-red-300">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-md border border-[#19C765]/50 bg-[#19C765]/10 p-3 text-xs font-semibold text-[#15803d] dark:text-[#A5F02F]">
          {notice}
        </div>
      )}

      {lastDeleteAudit && (
        <div className="rounded-md border border-amber-500/45 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-100">
          <div className="flex items-center gap-1.5 font-extrabold">
            <Mail className="h-4 w-4 text-amber-500" />
            Removal Audit Email Status: {lastDeleteAudit.adminEmailStatus} ({lastDeleteAudit.adminEmailTarget || "no email"})
          </div>
          <p className="mt-1 text-[11px] opacity-90">
            Removed User #{lastDeleteAudit.deletedUser.id}: {lastDeleteAudit.deletedUser.name} ({lastDeleteAudit.deletedUser.phone}).{" "}
            {lastDeleteAudit.providerInfo}
          </p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: User List */}
        <div className="card space-y-3 p-4 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-[#0D2414] dark:text-white">
              <UserCheck className="h-4 w-4 text-[#19C765]" />
              Users Directory
            </h2>
            <div className="flex gap-1 text-[11px]">
              {(["all", "pending", "verified"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setFilterMode(m)}
                  className={`rounded-sm px-2 py-0.5 font-bold capitalize ${
                    filterMode === m
                      ? "bg-[#A5F02F] text-[#050805]"
                      : "border border-[#c8ded0] text-[#4F6B57] dark:border-[#163621] dark:text-[#98B4A0]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#789582]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, email, district, crop..."
              className="input h-9 min-h-0 pl-8 text-xs"
            />
          </div>

          <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
            {filteredUsers.map((u) => {
              const selected = u.id === selectedId;
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => setSelectedId(u.id)}
                  className={`w-full rounded-md border p-3 text-left transition ${
                    selected
                      ? "border-[#19C765] bg-[#19C765]/10 dark:bg-[#0d2415]"
                      : "border-[#c8ded0] bg-[#f8fbf9] hover:border-[#19C765] dark:border-[#163621] dark:bg-[#050906]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#0D2414] dark:text-white">
                      #{u.id} • {u.name}
                    </span>
                    <span
                      className={`rounded-sm px-2 py-0.5 text-[10px] font-bold ${
                        u.dataVerified
                          ? "bg-[#19C765]/20 text-[#15803d] dark:text-[#A5F02F]"
                          : "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      {u.dataVerified ? "Verified" : "Pending"}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#4F6B57] dark:text-[#98B4A0]">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3 w-3" /> {u.phone}
                    </span>
                    {u.email && (
                      <span className="inline-flex items-center gap-1 truncate">
                        <Mail className="h-3 w-3" /> {u.email}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-[10px] text-[#789582]">
                    {u.district || u.state || "India"} • {u.primaryCrop || "crop"} ({u.farmAreaAcres ?? 2} ac) • Docs: {u.docCount ?? 0}
                  </div>
                </button>
              );
            })}
            {!loading && filteredUsers.length === 0 && (
              <p className="py-6 text-center text-xs text-[#789582]">No registered users found.</p>
            )}
          </div>
        </div>

        {/* Right: Selected User Data Verification & Removal */}
        <div className="card space-y-4 p-5 lg:col-span-7">
          {!selectedUser ? (
            <div className="py-12 text-center text-xs text-[#789582]">
              Select a user from the list to inspect their submitted data, verify their profile, or remove the account.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#c8ded0] pb-3 dark:border-[#163621]">
                <div>
                  <h2 className="text-lg font-extrabold text-[#0D2414] dark:text-white">
                    {selectedUser.name} (#{selectedUser.id})
                  </h2>
                  <div className="mt-1 flex flex-wrap gap-3 text-xs text-[#4F6B57] dark:text-[#98B4A0]">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5" /> {selectedUser.phone}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3.5 w-3.5" /> {selectedUser.email || "No email"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> {[selectedUser.village, selectedUser.district, selectedUser.state].filter(Boolean).join(", ")}
                    </span>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1 rounded-sm px-2.5 py-1 text-xs font-extrabold ${
                    selectedUser.dataVerified
                      ? "bg-[#19C765]/20 text-[#15803d] dark:text-[#A5F02F]"
                      : "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  {selectedUser.dataVerified ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                  {selectedUser.dataVerified ? "Data Verified" : "Pending Verification"}
                </span>
              </div>

              {/* Submitted Farm & KYC Data Grid */}
              <div className="grid gap-2.5 text-xs sm:grid-cols-3">
                <div className="rounded-sm border border-[#c8ded0] bg-[#f4f9f5] p-2.5 dark:border-[#163621] dark:bg-[#050805]">
                  <div className="text-[10px] font-bold uppercase text-[#789582]">Crop &amp; Land</div>
                  <div className="mt-0.5 font-bold capitalize text-[#0D2414] dark:text-white">
                    <Sprout className="mr-1 inline h-3.5 w-3.5 text-[#19C765]" />
                    {selectedUser.primaryCrop || "-"} • {selectedUser.farmAreaAcres ?? 2} ac
                  </div>
                </div>
                <div className="rounded-sm border border-[#c8ded0] bg-[#f4f9f5] p-2.5 dark:border-[#163621] dark:bg-[#050805]">
                  <div className="text-[10px] font-bold uppercase text-[#789582]">7/12 Survey / Gat No.</div>
                  <div className="mt-0.5 font-bold text-[#0D2414] dark:text-white">
                    {selectedUser.surveyOrGatNumber || "Not uploaded"}
                  </div>
                </div>
                <div className="rounded-sm border border-[#c8ded0] bg-[#f4f9f5] p-2.5 dark:border-[#163621] dark:bg-[#050805]">
                  <div className="text-[10px] font-bold uppercase text-[#789582]">ID / Bank (Masked)</div>
                  <div className="mt-0.5 truncate font-bold text-[#0D2414] dark:text-white">
                    {selectedUser.aadhaarMasked || selectedUser.panMasked || selectedUser.bankIfsc || "None"}
                  </div>
                </div>
              </div>

              {/* Uploaded User Vault Documents */}
              <div className="space-y-2">
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase text-[#4F6B57] dark:text-[#98B4A0]">
                  <FileText className="h-3.5 w-3.5 text-[#19C765]" />
                  Uploaded Vault Documents ({userDocs.length})
                </h3>
                {docsLoading ? (
                  <p className="text-xs text-[#789582]">Loading documents...</p>
                ) : userDocs.length === 0 ? (
                  <p className="rounded-sm border border-dashed border-[#c8ded0] p-3 text-xs text-[#789582] dark:border-[#163621]">
                    No documents uploaded in user&apos;s vault yet.
                  </p>
                ) : (
                  <div className="grid max-h-44 gap-2 overflow-y-auto sm:grid-cols-2">
                    {userDocs.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex items-center gap-2.5 rounded-sm border border-[#c8ded0] bg-[#f8fbf9] p-2 text-xs dark:border-[#163621] dark:bg-[#050805]"
                      >
                        {doc.previewDataUrl ? (
                          <img
                            src={doc.previewDataUrl}
                            alt={doc.docType}
                            className="h-11 w-11 shrink-0 rounded-sm object-cover"
                          />
                        ) : (
                          <FileText className="h-8 w-8 shrink-0 text-[#19C765]" />
                        )}
                        <div className="min-w-0">
                          <div className="truncate font-bold text-[#0D2414] dark:text-white">{doc.docType}</div>
                          <div className="truncate text-[10px] text-[#789582]">{doc.fileName}</div>
                          {doc.surveyOrGatNumber && (
                            <div className="text-[10px] font-semibold text-[#19C765]">Gat: {doc.surveyOrGatNumber}</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Verify Action Block */}
              <div className="space-y-2 rounded-md border border-[#19C765]/35 bg-[#f4f9f5] p-3.5 dark:bg-[#051008]">
                <label className="block text-[11px] font-bold uppercase text-[#4F6B57] dark:text-[#98B4A0]">
                  Data Verification Note
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={verifyNote}
                    onChange={(e) => setVerifyNote(e.target.value)}
                    placeholder="e.g. 7/12 survey number & farmer profile verified"
                    className="input h-9 min-h-0 flex-1 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => toggleVerification(true)}
                    className="btn-lime h-9 min-h-0 px-4 text-xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verify User Data
                  </button>
                  {selectedUser.dataVerified && (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => toggleVerification(false)}
                      className="btn-secondary h-9 min-h-0 px-3 text-xs"
                    >
                      Unverify
                    </button>
                  )}
                </div>
                {selectedUser.verifiedBy && (
                  <div className="text-[11px] text-[#789582]">
                    Last verified by {selectedUser.verifiedBy}
                    {selectedUser.verifiedAt ? ` on ${new Date(selectedUser.verifiedAt).toLocaleString()}` : ""}
                  </div>
                )}
              </div>

              {/* Remove User + Send Audit Email to Admin Own Email */}
              <div className="space-y-2 rounded-md border border-red-500/35 bg-red-500/5 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-red-600 dark:text-red-400">
                  <AlertTriangle className="h-4 w-4" />
                  Remove User &amp; Send Audit Email to Admin ({auditEmail || "Admin Inbox"})
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={removeReason}
                    onChange={(e) => setRemoveReason(e.target.value)}
                    placeholder="Removal reason (e.g. Duplicate account / invalid documents)"
                    className="input h-9 min-h-0 flex-1 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={removeSelectedUser}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-sm px-4 text-xs font-extrabold text-white transition ${
                      confirmDeleteId === selectedUser.id
                        ? "bg-red-700 hover:bg-red-800"
                        : "bg-red-600 hover:bg-red-700"
                    }`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {confirmDeleteId === selectedUser.id
                      ? "Confirm Permanent Removal"
                      : "Remove User & Email Admin"}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
