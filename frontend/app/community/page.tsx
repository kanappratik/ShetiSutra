"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  Hash,
  Lock,
  MessageCircle,
  Pin,
  Plus,
  Search,
  Send,
  ShieldCheck,
  ThumbsUp,
  Trash2,
  Unlock,
  UserCheck,
  Users,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, pickL10n } from "@/lib/i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { LoadingSpinner } from "@/components/ui/loading-animation";

interface ReplyItem {
  id: number;
  postId: number;
  authorId: number;
  authorName: string;
  authorRole: string;
  expertVerified: boolean;
  content: string;
  createdAt: string;
}

interface CommunityPost {
  id: number;
  channel: string;
  farmerId: number;
  authorName: string;
  authorRole: string;
  district?: string | null;
  crop?: string | null;
  title: string;
  content: string;
  imageDataUrl?: string | null;
  upvotes: number;
  resolved: boolean;
  replyCount: number;
  replies: ReplyItem[];
  createdAt: string;
}

interface CommunityChannel {
  id: number;
  slug: string;
  name: string;
  description: string;
  category: string;
  createdById: number;
  createdByName: string;
  createdByRole: string;
  pinned: boolean;
  locked: boolean;
  archived: boolean;
  postCount: number;
}

interface DirectoryUser {
  id: number;
  name: string;
  district?: string | null;
  primaryCrop?: string | null;
}

interface DirectMsg {
  id: number;
  senderId: number;
  senderName: string;
  recipientId: number;
  recipientName: string;
  content: string;
  imageDataUrl?: string | null;
  createdAt: string;
}

const FALLBACK_CHANNELS: CommunityChannel[] = [
  { id: 1, slug: "ask-experts", name: "ask-agri-experts", description: "Direct Q&A with agronomists", category: "expert-qa", createdById: 0, createdByName: "ShetiSutra Desk", createdByRole: "admin", pinned: true, locked: false, archived: false, postCount: 0 },
  { id: 2, slug: "crop-problems", name: "crop-problems", description: "Upload pest & leaf symptoms", category: "crop-help", createdById: 0, createdByName: "ShetiSutra Desk", createdByRole: "admin", pinned: true, locked: false, archived: false, postCount: 0 },
  { id: 3, slug: "general-farming", name: "general-farming", description: "Share harvest & farm tips", category: "general", createdById: 0, createdByName: "ShetiSutra Desk", createdByRole: "admin", pinned: false, locked: false, archived: false, postCount: 0 },
  { id: 4, slug: "local-district", name: "local-district-talk", description: "District weather & mandi chat", category: "regional", createdById: 0, createdByName: "ShetiSutra Desk", createdByRole: "admin", pinned: false, locked: false, archived: false, postCount: 0 },
  { id: 5, slug: "natural-organic", name: "natural-and-organic", description: "Jeevamrit & bio-inputs", category: "organic", createdById: 0, createdByName: "ShetiSutra Desk", createdByRole: "admin", pinned: false, locked: false, archived: false, postCount: 0 },
];

const CATEGORIES = [
  { id: "general", label: "General Farming" },
  { id: "crop-help", label: "Crop Problems & Pests" },
  { id: "regional", label: "District & Mandi" },
  { id: "organic", label: "Organic / Natural" },
  { id: "irrigation", label: "Water & Drip" },
  { id: "expert-qa", label: "Expert Q&A" },
];

async function compressPhoto(file: File): Promise<string | null> {
  if (!file.type.startsWith("image/")) return null;
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const maxSide = 680;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      } catch {
        resolve(null);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

function initials(name?: string | null): string {
  const clean = (name || "F").trim();
  const parts = clean.split(/\s+/);
  return parts.length >= 2
    ? (parts[0][0] + parts[1][0]).toUpperCase()
    : clean.slice(0, 2).toUpperCase();
}

export default function FarmerCommunityPage() {
  const { farmer, token, adminSession, adminToken, lang, ready } = useAuth();
  const isSignedIn = Boolean(token || adminSession);
  const isAdmin = Boolean(adminSession && adminToken);
  const myId = adminSession ? adminSession.id : (farmer?.id ?? null);
  const myName = adminSession?.name || farmer?.name || "Farmer";

  // Channels + Discord view mode
  const [channels, setChannels] = useState<CommunityChannel[]>(FALLBACK_CHANNELS);
  const [channelsOpen, setChannelsOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"channel" | "dm">("channel");
  const [channel, setChannel] = useState("ask-experts");
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [search, setSearch] = useState("");

  // Create Community Modal State (User + Admin)
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("general");
  const [newDesc, setNewDesc] = useState("");
  const [newPinned, setNewPinned] = useState(false);
  const [creatingCh, setCreatingCh] = useState(false);

  // Person-to-Person DM states
  const [members, setMembers] = useState<DirectoryUser[]>([]);
  const [activePeer, setActivePeer] = useState<DirectoryUser | null>(null);
  const [dmThread, setDmThread] = useState<DirectMsg[]>([]);
  const [memberSearch, setMemberSearch] = useState("");

  // Composer & Reply states
  const [composerText, setComposerText] = useState("");
  const [composerCrop, setComposerCrop] = useState(farmer?.primaryCrop || "onion");
  const [composerPhoto, setComposerPhoto] = useState<string | null>(null);
  const [openThreadId, setOpenThreadId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState<Record<number, string>>({});
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const p = new URLSearchParams(window.location.search);
    const qCh = p.get("channel");
    const qCrop = p.get("crop");
    const qTitle = p.get("title");
    const qNotes = p.get("notes");
    if (qCh) {
      setViewMode("channel");
      setChannel(qCh.toLowerCase());
    }
    if (qCrop) setComposerCrop(qCrop);
    if (qTitle || qNotes) {
      setComposerText([qTitle, qNotes].filter(Boolean).join(" — "));
    }
  }, []);

  const loadChannels = async () => {
    if (!isSignedIn) return;
    try {
      const list = await apiRequest<CommunityChannel[]>("/api/advisory/community/channels");
      if (Array.isArray(list) && list.length > 0) {
        setChannels(list);
        if (!list.some((c) => c.slug === channel)) {
          setChannel(list[0].slug);
        }
      }
    } catch {
      // keep fallback channels when offline
    }
  };

  const loadDirectory = async () => {
    if (!isSignedIn) return;
    try {
      const list = await apiRequest<DirectoryUser[]>("/api/auth/users/directory");
      const others = (list || []).filter((u) => (isAdmin ? true : u.id !== farmer?.id));
      setMembers(others);
    } catch {
      // ignore if signed out
    }
  };

  const loadChannelPosts = async (showLoader = false) => {
    if (!isSignedIn) return;
    if (showLoader) setLoadingPosts(true);
    try {
      const qs = new URLSearchParams({ channel });
      if (search.trim()) qs.set("q", search.trim());
      const rows = await apiRequest<CommunityPost[]>(`/api/advisory/community/posts?${qs.toString()}`);
      setPosts([...(rows || [])].reverse());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load channel messages.");
    } finally {
      if (showLoader) setLoadingPosts(false);
    }
  };

  const loadDmThread = async (peerId: number, showLoader = false) => {
    if (!isSignedIn) return;
    if (showLoader) setLoadingPosts(true);
    try {
      const msgs = await apiRequest<DirectMsg[]>(`/api/advisory/community/dm/${peerId}`);
      setDmThread(msgs || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load direct messages.");
    } finally {
      if (showLoader) setLoadingPosts(false);
    }
  };

  useEffect(() => {
    if (!ready) return;
    loadChannels().catch(() => undefined);
    loadDirectory().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, token, adminSession, myId]);

  useEffect(() => {
    if (!ready || !isSignedIn) return;
    if (viewMode === "channel") {
      loadChannelPosts(true).catch(() => undefined);
    } else if (activePeer) {
      loadDmThread(activePeer.id, true).catch(() => undefined);
    }
    const timer = setInterval(() => {
      if (viewMode === "channel") {
        loadChannelPosts(false).catch(() => undefined);
      } else if (activePeer) {
        loadDmThread(activePeer.id, false).catch(() => undefined);
      }
    }, 5000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, isSignedIn, viewMode, channel, activePeer?.id, search]);

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      setError("Please sign in to create a community.");
      return;
    }
    if (!newName.trim()) return;
    setCreatingCh(true);
    setError("");
    setNotice("");
    try {
      const created = await apiRequest<CommunityChannel>("/api/advisory/community/channels", {
        method: "POST",
        body: JSON.stringify({
          name: newName.trim(),
          category: newCategory,
          description: newDesc.trim() || "Farmer community discussion channel",
          pinned: isAdmin ? newPinned : false,
        }),
      });
      await loadChannels();
      setChannel(created.slug);
      setViewMode("channel");
      setNewName("");
      setNewDesc("");
      setNewPinned(false);
      setCreateOpen(false);
      setNotice(`Community #${created.name} created!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create community.");
    } finally {
      setCreatingCh(false);
    }
  };

  const toggleChannelLock = async (ch: CommunityChannel) => {
    if (!isAdmin) return;
    try {
      await apiRequest(`/api/advisory/community/channels/${ch.slug}`, {
        method: "PATCH",
        body: JSON.stringify({ locked: !ch.locked }),
      });
      await loadChannels();
      setNotice(`#${ch.name} ${ch.locked ? "unlocked" : "locked"} by Admin.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update channel lock.");
    }
  };

  const toggleChannelPin = async (ch: CommunityChannel) => {
    if (!isAdmin) return;
    try {
      await apiRequest(`/api/advisory/community/channels/${ch.slug}`, {
        method: "PATCH",
        body: JSON.stringify({ pinned: !ch.pinned }),
      });
      await loadChannels();
      setNotice(`#${ch.name} ${ch.pinned ? "unpinned" : "pinned to top"}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to pin community.");
    }
  };

  const removeChannel = async (ch: CommunityChannel) => {
    try {
      await apiRequest(`/api/advisory/community/channels/${ch.slug}`, { method: "DELETE" });
      await loadChannels();
      setNotice(`Community #${ch.name} removed.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove community.");
    }
  };

  const startDmWithAuthor = (peerId: number, peerName: string) => {
    if (!isSignedIn) {
      setError("Please sign in to start a direct chat.");
      return;
    }
    if (peerId === 0 || (!isAdmin && peerId === myId)) return;
    const found = members.find((m) => m.id === peerId) || { id: peerId, name: peerName };
    setActivePeer(found);
    setViewMode("dm");
  };

  const handleSendMain = async (e: React.FormEvent) => {
    e.preventDefault();
    const txt = composerText.trim();
    if (!txt && !composerPhoto) return;
    if (!isSignedIn) {
      setError("Please sign in to send messages.");
      return;
    }
    setSending(true);
    setError("");
    try {
      if (viewMode === "dm" && activePeer) {
        await apiRequest(`/api/advisory/community/dm/${activePeer.id}`, {
          method: "POST",
          body: JSON.stringify({
            senderName: myName,
            recipientName: activePeer.name,
            content: txt || "Shared a field image",
            imageDataUrl: composerPhoto,
          }),
        });
        setComposerText("");
        setComposerPhoto(null);
        await loadDmThread(activePeer.id);
      } else {
        const autoTitle = txt.length > 72 ? `${txt.slice(0, 69)}...` : (txt || "Field Crop Photo");
        await apiRequest("/api/advisory/community/posts", {
          method: "POST",
          body: JSON.stringify({
            channel,
            authorName: myName,
            district: farmer?.district || "Pune",
            crop: composerCrop,
            title: autoTitle,
            content: txt || "See attached crop photo for expert review.",
            imageDataUrl: composerPhoto,
          }),
        });
        setComposerText("");
        setComposerPhoto(null);
        await loadChannelPosts();
      }
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 80);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send message.");
    } finally {
      setSending(false);
    }
  };

  const sendThreadReply = async (postId: number) => {
    const txt = (replyText[postId] || "").trim();
    if (!txt || !isSignedIn) return;
    setReplyText((prev) => ({ ...prev, [postId]: "" }));
    try {
      await apiRequest(`/api/advisory/community/posts/${postId}/replies`, {
        method: "POST",
        body: JSON.stringify({
          authorName: myName,
          content: txt,
          asExpert: isAdmin,
        }),
      });
      await loadChannelPosts();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reply failed.");
    }
  };

  const deletePost = async (postId: number) => {
    await apiRequest(`/api/advisory/community/posts/${postId}`, { method: "DELETE" });
    await loadChannelPosts();
  };

  const deleteReply = async (postId: number, replyId: number) => {
    await apiRequest(`/api/advisory/community/posts/${postId}/replies/${replyId}`, { method: "DELETE" });
    await loadChannelPosts();
  };

  const deleteDmMsg = async (dmId: number) => {
    if (!activePeer) return;
    await apiRequest(`/api/advisory/community/dm/message/${dmId}`, { method: "DELETE" });
    await loadDmThread(activePeer.id);
  };

  const filteredMembers = members.filter((m) =>
    !memberSearch.trim()
      ? true
      : m.name.toLowerCase().includes(memberSearch.toLowerCase()) ||
        (m.district || "").toLowerCase().includes(memberSearch.toLowerCase())
  );

  const activeChannelObj = channels.find((c) => c.slug === channel) || channels[0] || FALLBACK_CHANNELS[0];

  if (!ready) {
    return <LoadingSpinner label="Opening ShetiSutra Community Hub..." />;
  }

  return (
    <div className="space-y-3 pb-24 lg:pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">
              <Users className="h-3 w-3" />
              {pickL10n({ en: "Community Channels & Direct Chat", hi: "समुदाय चैनल व सीधी चैट", mr: "समुदाय चॅनेल्स व थेट चॅट" }, lang)}
            </Badge>
            {isAdmin && (
              <Badge variant="default">
                <ShieldCheck className="h-3 w-3" />
                {pickL10n({ en: "Admin Moderation Mode", hi: "एडमिन नियंत्रण", mr: "अॅडमिन नियंत्रण" }, lang)}
              </Badge>
            )}
          </div>
          <h1 className="mt-1 text-xl font-extrabold text-[#0D2414] dark:text-white">
            {pickL10n({ en: "ShetiSutra Community Hub", hi: "शेतीसूत्र किसान समुदाय", mr: "शेतीसूत्र शेतकरी समुदाय" }, lang)}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSignedIn ? (
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-3.5 w-3.5" />
                  {pickL10n({ en: "New Community", hi: "नया समुदाय", mr: "नवीन समुदाय" }, lang)}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>
                    {pickL10n({ en: "Create a New Community Channel", hi: "नया समुदाय चैनल बनाएँ", mr: "नवीन समुदाय तयार करा" }, lang)}
                  </DialogTitle>
                  <DialogDescription>
                    {pickL10n(
                      {
                        en: "Farmers and Admins can start dedicated crop, district, or topic channels.",
                        hi: "किसान और एडमिन फसल, जिला या विषय के आधार पर समुदाय बना सकते हैं।",
                        mr: "शेतकरी व अॅडमिन पीक, जिल्हा किंवा विषयानुसार नवीन समुदाय सुरू करू शकतात.",
                      },
                      lang
                    )}
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleCreateChannel} className="mt-3 space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold">
                      {pickL10n({ en: "Community Name *", hi: "समुदाय का नाम *", mr: "समुदायाचे नाव *" }, lang)}
                    </label>
                    <input
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder={pickL10n({ en: "e.g. Nashik Grape Growers", hi: "जैसे: नासिक अंगूर किसान", mr: "उदा. नाशिक द्राक्ष उत्पादक" }, lang)}
                      required
                      className="input text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">
                      {pickL10n({ en: "Category", hi: "श्रेणी", mr: "प्रकार" }, lang)}
                    </label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      className="input text-xs"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>{cat.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold">
                      {pickL10n({ en: "Topic Description", hi: "विषय विवरण", mr: "समुदाय माहिती" }, lang)}
                    </label>
                    <input
                      value={newDesc}
                      onChange={(e) => setNewDesc(e.target.value)}
                      placeholder={pickL10n({ en: "Short note on what farmers can share here...", hi: "यहाँ किसान क्या साझा करें...", mr: "येथे शेतकरी काय चर्चा करतील..." }, lang)}
                      className="input text-xs"
                    />
                  </div>
                  {isAdmin && (
                    <label className="flex items-center gap-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={newPinned}
                        onChange={(e) => setNewPinned(e.target.checked)}
                      />
                      {pickL10n({ en: "Pin this community to the top of the channel list", hi: "इस समुदाय को सबसे ऊपर पिन करें", mr: "हा समुदाय यादीत सर्वात वर पिन करा" }, lang)}
                    </label>
                  )}
                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                      {pickL10n({ en: "Cancel", hi: "रद्द करें", mr: "रद्द करा" }, lang)}
                    </Button>
                    <Button type="submit" disabled={creatingCh || !newName.trim()}>
                      {creatingCh
                        ? pickL10n({ en: "Creating...", hi: "बन रहा है...", mr: "तयार होत आहे..." }, lang)
                        : pickL10n({ en: "Create Community", hi: "समुदाय बनाएँ", mr: "समुदाय तयार करा" }, lang)}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          ) : (
            <Link href="/login" className="btn-lime min-h-0 px-4 py-2 text-xs">
              {pickL10n({ en: "Sign In to Chat & Create Community", hi: "चैट व समुदाय बनाने हेतु लॉगिन करें", mr: "चॅट व नवीन समुदायासाठी लॉगिन करा" }, lang)}
            </Link>
          )}
          {isAdmin && (
            <Link href="/admin?tab=communities" className="btn-secondary min-h-0 px-3 py-1.5 text-xs">
              {pickL10n({ en: "Admin Community Manager", hi: "एडमिन समुदाय प्रबंधन", mr: "अॅडमिन समुदाय व्यवस्थापन" }, lang)}
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs font-semibold text-rose-400">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-md border border-[#19C765]/50 bg-[#19C765]/10 p-2.5 text-xs font-semibold text-[#15803d] dark:text-[#A5F02F]">
          {notice}
        </div>
      )}

      {/* Discord Workspace Container */}
      <div className="grid overflow-hidden rounded-lg border border-[#c8ded0] bg-white shadow-xl lg:grid-cols-12 dark:border-[#164028] dark:bg-[#050805]">
        {/* Left Server Rail: Channels (Down-Arrow Dropdown) + Direct Messages */}
        <aside className="flex flex-col border-b border-[#c8ded0] bg-[#f4f9f5] p-3 lg:col-span-3 lg:border-b-0 lg:border-r dark:border-[#164028] dark:bg-[#080F0A]">
          <div className="mb-2 flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase tracking-wider text-[#789582]">
            <span># {pickL10n({ en: "Communities", hi: "समुदाय", mr: "समुदाय" }, lang)} ({channels.length})</span>
            {isSignedIn && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-0.5 rounded bg-[#143B25] px-1.5 py-0.5 text-[10px] font-bold text-[#A5F02F] hover:bg-[#19C765] hover:text-black"
                title="Create new community"
              >
                <Plus className="h-3 w-3" /> {pickL10n({ en: "Add", hi: "जोड़ें", mr: "जोडा" }, lang)}
              </button>
            )}
          </div>

          {/* Clickable Active Community Bar with Down Arrow to show list of communities */}
          <button
            type="button"
            onClick={() => setChannelsOpen((v) => !v)}
            aria-expanded={channelsOpen}
            className="flex w-full items-center justify-between gap-2 rounded-md border border-[#c8ded0] bg-white px-3 py-2 text-left text-xs font-extrabold text-[#0D2414] transition hover:border-[#19C765] dark:border-[#164028] dark:bg-[#050906] dark:text-white"
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <Hash className="h-3.5 w-3.5 shrink-0 text-[#A5F02F]" />
              <span className="truncate">{activeChannelObj.name}</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#A5F02F] transition-transform duration-200 ${
                channelsOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          <AnimatePresence initial={false}>
            {channelsOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="mt-2 max-h-60 space-y-1 overflow-y-auto pr-0.5"
              >
                {channels.map((ch) => {
                  const selected = viewMode === "channel" && channel === ch.slug;
                  const canDelete = isAdmin || (!isAdmin && ch.createdByRole === "farmer" && ch.createdById === myId);
                  return (
                    <div key={ch.slug} className="group flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setViewMode("channel");
                          setChannel(ch.slug);
                          setChannelsOpen(false);
                        }}
                        className={`flex min-w-0 flex-1 items-center gap-1.5 rounded-sm px-2.5 py-2 text-left text-xs transition ${
                          selected
                            ? "bg-[#A5F02F] font-extrabold text-black"
                            : "font-semibold text-[#36503e] hover:bg-[#e5f2e9] dark:text-[#A7B9AC] dark:hover:bg-[#0F1E14] dark:hover:text-white"
                        }`}
                      >
                        <Hash className="h-3.5 w-3.5 shrink-0 opacity-80" />
                        <span className="truncate flex-1">{ch.name}</span>
                        {ch.pinned && <Pin className="h-3 w-3 shrink-0 opacity-75" />}
                        {ch.locked && <Lock className="h-3 w-3 shrink-0 opacity-75" />}
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => removeChannel(ch)}
                          className="hidden rounded p-1 text-rose-500 hover:bg-rose-500/15 group-hover:inline-flex"
                          title="Delete community"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-3 border-t border-[#c8ded0] pt-3 dark:border-[#164028]">
            <div className="mb-2 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-[#789582]">
              <span>@ {pickL10n({ en: "Direct Messages", hi: "सीधा संदेश (DM)", mr: "थेट संदेश (DM)" }, lang)}</span>
              <span className="rounded bg-[#143B25] px-1.5 py-0.5 text-[9px] text-[#A5F02F]">
                {members.length} {pickL10n({ en: "Farmers", hi: "किसान", mr: "शेतकरी" }, lang)}
              </span>
            </div>

            <input
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder={pickL10n({ en: "Find farmer to DM...", hi: "किसान खोजें...", mr: "शेतकरी शोधा..." }, lang)}
              className="mb-2 w-full rounded-sm border border-[#c8ded0] bg-white px-2.5 py-1.5 text-[11px] text-[#0D2414] outline-none focus:border-[#19C765] dark:border-[#164028] dark:bg-black dark:text-white"
            />

            <div className="max-h-36 space-y-1 overflow-y-auto pr-0.5 lg:max-h-56">
              {!isSignedIn ? (
                <div className="px-2 py-2 text-[11px] text-[#789582]">Sign in to chat 1-on-1 with farmers.</div>
              ) : filteredMembers.length === 0 ? (
                <div className="px-2 py-2 text-[11px] text-[#789582]">No other registered members yet.</div>
              ) : (
                filteredMembers.map((m) => {
                  const selected = viewMode === "dm" && activePeer?.id === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setActivePeer(m);
                        setViewMode("dm");
                      }}
                      className={`flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left transition ${
                        selected
                          ? "bg-[#19C765] font-extrabold text-black"
                          : "hover:bg-[#e5f2e9] dark:hover:bg-[#0F1E14]"
                      }`}
                    >
                      <div className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#143B25] text-[10px] font-black text-[#A5F02F]">
                        {initials(m.name)}
                        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-black bg-[#19C765]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className={`truncate text-xs font-bold ${selected ? "text-black" : "text-[#0D2414] dark:text-white"}`}>
                          {m.name}
                        </div>
                        <div className={`truncate text-[10px] ${selected ? "text-black/75" : "text-[#789582]"}`}>
                          {m.district || "Farmer"}{m.primaryCrop ? ` • ${m.primaryCrop}` : ""}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </aside>

        {/* Right Discord Live Chat Panel */}
        <div className="flex h-[420px] flex-col sm:h-[490px] lg:col-span-9 lg:h-[520px]">
          {/* Active Room Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c8ded0] bg-[#eef6f0] px-4 py-2.5 dark:border-[#164028] dark:bg-[#070E09]">
            <div className="flex items-center gap-2">
              {viewMode === "dm" && activePeer ? (
                <>
                  <UserCheck className="h-4 w-4 text-[#A5F02F]" />
                  <div>
                    <div className="text-sm font-extrabold text-[#0D2414] dark:text-white">
                      @{activePeer.name}
                    </div>
                    <div className="text-[11px] text-[#789582]">
                      Private Person-to-Person Chat • {activePeer.district || "ShetiSutra Member"}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <Hash className="h-4 w-4 text-[#19C765]" />
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#0D2414] dark:text-white">
                      <span>{activeChannelObj.name}</span>
                      {activeChannelObj.locked && (
                        <Badge variant="warning">Locked</Badge>
                      )}
                    </div>
                    <div className="text-[11px] text-[#789582]">
                      {activeChannelObj.description} • Created by {activeChannelObj.createdByName}
                    </div>
                  </div>
                </>
              )}
            </div>

            {viewMode === "channel" && (
              <div className="flex flex-wrap items-center gap-2">
                {isAdmin && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => toggleChannelPin(activeChannelObj)}
                      title="Pin/Unpin Community"
                    >
                      <Pin className="h-3 w-3" />
                      {activeChannelObj.pinned ? "Unpin" : "Pin"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => toggleChannelLock(activeChannelObj)}
                      title="Lock/Unlock Posting"
                    >
                      {activeChannelObj.locked ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                      {activeChannelObj.locked ? "Unlock" : "Lock"}
                    </Button>
                  </>
                )}

                <div className="relative w-44">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#789582]" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search channel..."
                    className="w-full rounded-sm border border-[#c8ded0] bg-white py-1.5 pl-8 pr-2.5 text-xs text-[#0D2414] outline-none focus:border-[#19C765] dark:border-[#164028] dark:bg-black dark:text-white"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Scrollable Message Stream */}
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {loadingPosts ? (
              <LoadingSpinner label="Syncing live community feed..." compact />
            ) : viewMode === "dm" ? (
              !activePeer ? (
                <div className="py-16 text-center text-xs text-[#789582]">
                  Select a farmer on the left under Direct Messages to start a private 1-on-1 chat.
                </div>
              ) : dmThread.length === 0 ? (
                <div className="py-16 text-center text-xs text-[#789582]">
                  Start of your private conversation with <strong className="text-[#A5F02F]">@{activePeer.name}</strong>. Say hello below!
                </div>
              ) : (
                dmThread.map((m) => {
                  const isMe = m.senderId === myId;
                  return (
                    <motion.div
                      key={m.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="group flex items-start gap-3 rounded-md p-2 hover:bg-[#f4f9f5] dark:hover:bg-[#0A140D]"
                    >
                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-black ${isMe ? "bg-[#A5F02F] text-black" : "bg-[#143B25] text-[#A5F02F]"}`}>
                        {initials(m.senderName)}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs">
                            <span className={`font-extrabold ${isMe ? "text-[#15803d] dark:text-[#A5F02F]" : "text-[#0D2414] dark:text-white"}`}>
                              {m.senderName}
                            </span>
                            <span className="text-[10px] text-[#789582]">
                              {new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </div>
                          {(isMe || isAdmin) && (
                            <button
                              type="button"
                              onClick={() => deleteDmMsg(m.id)}
                              className="rounded p-1 text-rose-500 opacity-0 hover:bg-rose-500/10 group-hover:opacity-100"
                              title="Delete message"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="text-xs leading-relaxed text-[#0D2414] dark:text-[#DCE9E0]">{m.content}</p>
                        {m.imageDataUrl && (
                          <img src={m.imageDataUrl} alt="Attachment" className="max-h-52 rounded border border-[#164028] object-cover" />
                        )}
                      </div>
                    </motion.div>
                  );
                })
              )
            ) : posts.length === 0 ? (
              <div className="py-16 text-center text-xs text-[#789582]">
                {isSignedIn
                  ? `No messages in #${activeChannelObj.name} yet. Type below to start discussing!`
                  : "Sign in above to read and participate in community discussions."}
              </div>
            ) : (
              posts.map((post) => {
                const isMine = (!isAdmin && post.farmerId === myId) || isAdmin;
                const threadOpen = openThreadId === post.id || post.replies.length > 0;
                return (
                  <motion.div
                    key={post.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="group rounded-md border border-transparent p-2.5 transition hover:border-[#164028] hover:bg-[#f4f9f5] dark:hover:bg-[#09120C]"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#143B25] text-xs font-black text-[#A5F02F]">
                        {initials(post.authorName)}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="font-extrabold text-[#0D2414] dark:text-white">{post.authorName}</span>
                            {post.authorRole === "expert" && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-[#A5F02F] px-1.5 py-0.5 text-[9px] font-black text-black">
                                <ShieldCheck className="h-2.5 w-2.5" /> EXPERT / ADMIN
                              </span>
                            )}
                            {post.crop && (
                              <span className="rounded bg-[#143B25] px-1.5 py-0.5 text-[10px] font-bold capitalize text-[#A5F02F]">
                                {post.crop}
                              </span>
                            )}
                            {post.district && (
                              <span className="text-[10px] text-[#789582]">{post.district}</span>
                            )}
                            <span className="text-[10px] text-[#789582]">
                              • {new Date(post.createdAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                            </span>
                            {post.resolved && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#19C765]">
                                <CheckCircle2 className="h-3 w-3" /> Solved
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 text-[11px]">
                            <button
                              type="button"
                              onClick={() => apiRequest(`/api/advisory/community/posts/${post.id}/upvote`, { method: "POST" }).then(() => loadChannelPosts())}
                              className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-bold text-[#19C765] hover:bg-[#143B25]"
                            >
                              <ThumbsUp className="h-3 w-3" /> {post.upvotes}
                            </button>
                            <button
                              type="button"
                              onClick={() => setOpenThreadId(openThreadId === post.id ? null : post.id)}
                              className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-bold text-[#789582] hover:text-white"
                            >
                              <MessageCircle className="h-3 w-3" /> Reply
                            </button>
                            {(isMine || isAdmin) && (
                              <button
                                type="button"
                                onClick={() => apiRequest(`/api/advisory/community/posts/${post.id}/resolve`, { method: "POST" }).then(() => loadChannelPosts())}
                                className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-bold text-[#19C765] hover:bg-[#143B25]"
                                title="Toggle Solved"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                              </button>
                            )}
                            {post.farmerId > 0 && (isAdmin || post.farmerId !== myId) && (
                              <button
                                type="button"
                                onClick={() => startDmWithAuthor(post.farmerId, post.authorName)}
                                className="inline-flex items-center gap-1 rounded bg-[#143B25]/70 px-2 py-0.5 text-[10px] font-bold text-[#A5F02F] hover:bg-[#19C765] hover:text-black"
                                title="Private 1-on-1 Chat"
                              >
                                DM
                              </button>
                            )}
                            {(isMine && (isAdmin || post.farmerId > 0)) && (
                              <button
                                type="button"
                                onClick={() => deletePost(post.id)}
                                className="rounded p-1 text-rose-500 hover:bg-rose-500/10"
                                title="Delete post"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>

                        {post.title !== post.content && (
                          <div className="text-xs font-bold text-[#15803d] dark:text-[#A5F02F]">{post.title}</div>
                        )}
                        <p className="text-xs leading-relaxed text-[#0D2414] dark:text-[#DCE9E0]">{post.content}</p>
                        {post.imageDataUrl && (
                          <img src={post.imageDataUrl} alt={post.title} className="max-h-56 rounded border border-[#164028] object-cover" />
                        )}

                        {/* Compact Discord Thread Replies */}
                        {threadOpen && (
                          <div className="mt-2 space-y-1.5 border-l-2 border-[#164028] pl-3">
                            {post.replies.map((rep) => (
                              <div key={rep.id} className="flex items-start justify-between gap-2 text-xs">
                                <div>
                                  <span className={`font-extrabold ${rep.expertVerified ? "text-[#A5F02F]" : "text-[#0D2414] dark:text-white"}`}>
                                    {rep.authorName}
                                  </span>
                                  {rep.expertVerified && (
                                    <span className="ml-1.5 rounded bg-[#A5F02F] px-1 py-0.2 text-[9px] font-black text-black">
                                      EXPERT
                                    </span>
                                  )}
                                  <span className="ml-2 text-[#36503e] dark:text-[#C4D6CA]">{rep.content}</span>
                                </div>
                                {isAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => deleteReply(post.id, rep.id)}
                                    className="text-rose-500 hover:text-rose-400"
                                    title="Remove reply"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            ))}

                            {isSignedIn && (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  void sendThreadReply(post.id);
                                }}
                                className="flex gap-1.5 pt-1"
                              >
                                <input
                                  value={replyText[post.id] || ""}
                                  onChange={(e) => setReplyText((prev) => ({ ...prev, [post.id]: e.target.value }))}
                                  placeholder={`Reply to ${post.authorName}...`}
                                  className="flex-1 rounded-sm border border-[#c8ded0] bg-white px-2.5 py-1 text-xs text-[#0D2414] outline-none focus:border-[#19C765] dark:border-[#164028] dark:bg-black dark:text-white"
                                />
                                <button type="submit" className="btn-lime min-h-0 px-3 py-1 text-[11px]">
                                  Send
                                </button>
                              </form>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Pinned Bottom Discord Composer */}
          <form
            onSubmit={handleSendMain}
            className="flex flex-wrap items-center gap-2 border-t border-[#c8ded0] bg-[#eef6f0] p-3 dark:border-[#164028] dark:bg-[#070E09]"
          >
            <label
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-sm border border-[#c8ded0] bg-white text-[#19C765] hover:border-[#A5F02F] dark:border-[#164028] dark:bg-black"
              title="Attach Crop Photo"
            >
              <Camera className="h-4 w-4" />
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setComposerPhoto(await compressPhoto(f));
                }}
              />
            </label>

            {viewMode === "channel" && (
              <select
                value={composerCrop}
                onChange={(e) => setComposerCrop(e.target.value)}
                className="h-9 rounded-sm border border-[#c8ded0] bg-white px-2 text-xs font-bold text-[#0D2414] outline-none dark:border-[#164028] dark:bg-black dark:text-white"
              >
                {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
              </select>
            )}

            <input
              value={composerText}
              onChange={(e) => setComposerText(e.target.value)}
              disabled={viewMode === "channel" && activeChannelObj.locked && !isAdmin}
              placeholder={
                viewMode === "dm" && activePeer
                  ? `Message @${activePeer.name} privately...`
                  : activeChannelObj.locked && !isAdmin
                    ? `#${activeChannelObj.name} is locked by Admin`
                    : `Message #${activeChannelObj.name}...`
              }
              className="h-9 min-w-[150px] flex-1 rounded-sm border border-[#c8ded0] bg-white px-3 text-xs text-[#0D2414] outline-none focus:border-[#19C765] disabled:opacity-50 dark:border-[#164028] dark:bg-black dark:text-white"
            />

            {composerPhoto && (
              <span className="rounded bg-[#143B25] px-2 py-1 text-[10px] font-bold text-[#A5F02F]">
                Photo ✓
              </span>
            )}

            <button
              type="submit"
              disabled={sending || (viewMode === "dm" && !activePeer) || (viewMode === "channel" && activeChannelObj.locked && !isAdmin)}
              className="btn-lime h-9 min-h-0 px-4 text-xs"
            >
              <Send className="h-3.5 w-3.5" />
              {sending ? "..." : pickL10n({ en: "Send", hi: "भेजें", mr: "पाठवा" }, lang)}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
