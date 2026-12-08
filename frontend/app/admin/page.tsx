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
  Users,
  XCircle,
} from "lucide-react";
import { FarmerDoc, FarmerProfile, getApiBase } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LoadingSpinner } from "@/components/ui/loading-animation";
import { AdminCommunityManager } from "@/components/AdminCommunityManager";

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
  const { adminToken, adminSession, logoutAdmin, ready } = useAuth();
  const [auditEmail, setAuditEmail] = useState<string | null>(null);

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

  const loadAdminUsers = async (tok = adminToken) => {
    if (!tok) return;
    setLoading(true);
    setError(null);
    try {
      const st = await adminApi<{ isAdmin: boolean; admin?: { notificationEmail?: string | null }; auditEmail?: string }>(
        "/api/auth/admin/status",
        tok
      );
      if (!st.isAdmin) {
        logoutAdmin();
        setError("Session expired. Please sign in again.");
        return;
      }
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

  if (!ready) {
    return <LoadingSpinner label="Loading Admin Console..." />;
  }

  // Redirect Prompt when no active Admin session
  if (!adminToken || !adminSession) {
    return (
      <div className="mx-auto max-w-md py-6">
        <div className="card space-y-4 p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-md bg-[#A5F02F] text-[#000000]">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-extrabold text-[#0D2414] dark:text-white">
            Admin Sign In Required
          </h1>
          <p className="text-xs text-[#4F6B57] dark:text-[#8aa393]">
            Please sign in using the Admin option on the Login page to open the console.
          </p>
          {error && (
            <div className="rounded-sm border border-rose-400 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-500/50 dark:bg-rose-950/40 dark:text-rose-200">
              {error}
            </div>
          )}
          <Link href="/login?role=admin" className="btn-lime inline-flex w-full justify-center">
            <Lock className="h-4 w-4" />
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  const verifiedCount = users.filter((u) => u.dataVerified).length;
  const pendingCount = users.length - verifiedCount;
  const defaultTab =
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("tab") === "communities"
      ? "communities"
      : "users";

  return (
    <Tabs defaultValue={defaultTab} className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#19C765]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin: {adminSession.name}
          </span>
          <h1 className="text-2xl font-extrabold text-[#0D2414] dark:text-white">
            Admin Console &amp; Community Control
          </h1>
          <p className="text-xs text-[#4F6B57] dark:text-[#98B4A0]">
            Verify user profile/document data, manage communities &amp; channels, and audit removals ({auditEmail || "Configured Inbox"}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <TabsList>
            <TabsTrigger value="users">
              <UserCheck className="h-3.5 w-3.5" />
              Users ({users.length})
            </TabsTrigger>
            <TabsTrigger value="communities">
              <Users className="h-3.5 w-3.5" />
              Communities
            </TabsTrigger>
          </TabsList>

          <button
            type="button"
            onClick={() => loadAdminUsers(adminToken)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-sm border border-[#19C765]/40 bg-[#f0f7f2] px-3 py-2 text-xs font-bold text-[#0D2414] hover:border-[#19C765] dark:bg-[#07180d] dark:text-[#A5F02F]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              logoutAdmin();
              setUsers([]);
              setSelectedId(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-sm border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-500 hover:bg-rose-500/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            Logout
          </button>
        </div>
      </div>

      <TabsContent value="users" className="space-y-5">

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
            {loading && filteredUsers.length === 0 && (
              <LoadingSpinner compact label="Loading registered users..." />
            )}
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
      </TabsContent>

      <TabsContent value="communities">
        <AdminCommunityManager />
      </TabsContent>
    </Tabs>
  );
}
