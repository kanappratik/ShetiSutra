"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  Hash,
  MessageCircle,
  Search,
  Send,
  ShieldCheck,
  ThumbsUp,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, pickL10n } from "@/lib/i18n";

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

const CHANNELS = [
  { id: "ask-experts", label: "ask-agri-experts", desc: "Direct Q&A with agronomists" },
  { id: "crop-problems", label: "crop-problems", desc: "Upload pest & leaf symptoms" },
  { id: "general-farming", label: "general-farming", desc: "Share harvest & farm tips" },
  { id: "local-district", label: "local-district-talk", desc: "District weather & mandi chat" },
  { id: "natural-organic", label: "natural-and-organic", desc: "Jeevamrit & bio-inputs" },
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
  const { farmer, token, adminSession, lang } = useAuth();
  const myId = adminSession ? adminSession.id : (farmer?.id ?? null);
  const myName = adminSession?.name || farmer?.name || "Farmer";

  // Discord view mode: Channel chat OR Person-to-Person 1-on-1 DM
  const [viewMode, setViewMode] = useState<"channel" | "dm">("channel");
  const [channel, setChannel] = useState("ask-experts");
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [search, setSearch] = useState("");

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

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const p = new URLSearchParams(window.location.search);
    const qCh = p.get("channel");
    const qCrop = p.get("crop");
    const qTitle = p.get("title");
    const qNotes = p.get("notes");
    if (qCh && CHANNELS.some((c) => c.id === qCh)) {
      setViewMode("channel");
      setChannel(qCh);
    }
    if (qCrop) setComposerCrop(qCrop);
    if (qTitle || qNotes) {
      setComposerText([qTitle, qNotes].filter(Boolean).join(" — "));
    }
  }, []);

  const loadDirectory = async () => {
    if (!token && !adminSession) return;
    try {
      const list = await apiRequest<DirectoryUser[]>("/api/auth/users/directory");
      const others = (list || []).filter((u) => u.id !== myId);
      setMembers(others);
    } catch {
      // ignore if signed out
    }
  };

  const loadChannelPosts = async () => {
    try {
      const qs = new URLSearchParams({ channel });
      if (search.trim()) qs.set("q", search.trim());
      const rows = await apiRequest<CommunityPost[]>(`/api/advisory/community/posts?${qs.toString()}`);
      // Chronological order like Discord (oldest top, newest bottom)
      setPosts([...(rows || [])].reverse());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load channel messages.");
    }
  };

  const loadDmThread = async (peerId: number) => {
    if (!token && !adminSession) return;
    try {
      const msgs = await apiRequest<DirectMsg[]>(`/api/advisory/community/dm/${peerId}`);
      setDmThread(msgs || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load direct messages.");
    }
  };

  useEffect(() => {
    loadDirectory().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, adminSession, myId]);

  useEffect(() => {
    if (viewMode === "channel") {
      loadChannelPosts().catch(() => undefined);
    } else if (activePeer) {
      loadDmThread(activePeer.id).catch(() => undefined);
    }
    const timer = setInterval(() => {
      if (viewMode === "channel") {
        loadChannelPosts().catch(() => undefined);
      } else if (activePeer) {
        loadDmThread(activePeer.id).catch(() => undefined);
      }
    }, 4500);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode, channel, activePeer?.id, search]);

  const startDmWithAuthor = (peerId: number, peerName: string) => {
    if (!token && !adminSession) {
      setError("Please sign in to start a direct chat.");
      return;
    }
    if (peerId === 0 || peerId === myId) return;
    const found = members.find((m) => m.id === peerId) || { id: peerId, name: peerName };
    setActivePeer(found);
    setViewMode("dm");
  };

  const handleSendMain = async (e: React.FormEvent) => {
    e.preventDefault();
    const txt = composerText.trim();
    if (!txt && !composerPhoto) return;
    if (!token && !adminSession) {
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
    if (!txt) return;
    if (!token && !adminSession) {
      setError("Please sign in to reply.");
      return;
    }
    setReplyText((prev) => ({ ...prev, [postId]: "" }));
    try {
      await apiRequest(`/api/advisory/community/posts/${postId}/replies`, {
        method: "POST",
        body: JSON.stringify({
          authorName: myName,
          content: txt,
          asExpert: Boolean(adminSession),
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

  const activeChannelObj = CHANNELS.find((c) => c.id === channel) || CHANNELS[0];

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#19C765]">
            <Users className="h-3.5 w-3.5" />
            Discord-Style Channels &amp; Person-to-Person Direct Chat
          </span>
          <h1 className="text-xl font-extrabold text-[#0D2414] dark:text-white">
            ShetiSutra Community Hub
          </h1>
        </div>
        {!token && !adminSession && (
          <Link href="/login" className="btn-lime min-h-0 px-4 py-2 text-xs">
            Sign In to Chat &amp; DM Farmers
          </Link>
        )}
      </div>

      {error && (
        <div className="rounded-sm border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs font-semibold text-rose-400">
          {error}
        </div>
      )}

      {/* Discord Workspace Container */}
      <div className="grid overflow-hidden rounded-md border border-[#c8ded0] bg-white shadow-xl lg:grid-cols-12 dark:border-[#164028] dark:bg-[#050805]">
        {/* Left Server Rail: Channels + Direct Messages */}
        <aside className="flex flex-col border-b border-[#c8ded0] bg-[#f4f9f5] p-3 lg:col-span-3 lg:border-b-0 lg:border-r dark:border-[#164028] dark:bg-[#080F0A]">
          <div className="mb-2 text-[10px] font-extrabold uppercase tracking-wider text-[#789582]">
            # Community Channels
          </div>
          <div className="space-y-0.5">
            {CHANNELS.map((ch) => {
              const selected = viewMode === "channel" && channel === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    setViewMode("channel");
                    setChannel(ch.id);
                  }}
                  className={`flex w-full items-center gap-2 rounded-sm px-2.5 py-2 text-left text-xs transition ${
                    selected
                      ? "bg-[#A5F02F] font-extrabold text-black"
                      : "font-semibold text-[#36503e] hover:bg-[#e5f2e9] dark:text-[#A7B9AC] dark:hover:bg-[#0F1E14] dark:hover:text-white"
                  }`}
                >
                  <Hash className="h-3.5 w-3.5 shrink-0 opacity-80" />
                  <span className="truncate">{ch.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 border-t border-[#c8ded0] pt-3 dark:border-[#164028]">
            <div className="mb-2 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-[#789582]">
              <span>@ Direct Messages</span>
              <span className="rounded bg-[#143B25] px-1.5 py-0.5 text-[9px] text-[#A5F02F]">
                {members.length} Farmers
              </span>
            </div>

            <input
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="Find farmer to DM..."
              className="mb-2 w-full rounded-sm border border-[#c8ded0] bg-white px-2.5 py-1.5 text-[11px] text-[#0D2414] outline-none focus:border-[#19C765] dark:border-[#164028] dark:bg-black dark:text-white"
            />

            <div className="max-h-56 space-y-1 overflow-y-auto pr-0.5">
              {!token && !adminSession ? (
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
        <div className="flex h-[620px] flex-col lg:col-span-9">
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
                    <div className="text-sm font-extrabold text-[#0D2414] dark:text-white">
                      {activeChannelObj.label}
                    </div>
                    <div className="text-[11px] text-[#789582]">{activeChannelObj.desc}</div>
                  </div>
                </>
              )}
            </div>

            {viewMode === "channel" && (
              <div className="relative w-52">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#789582]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search channel..."
                  className="w-full rounded-sm border border-[#c8ded0] bg-white py-1.5 pl-8 pr-2.5 text-xs text-[#0D2414] outline-none focus:border-[#19C765] dark:border-[#164028] dark:bg-black dark:text-white"
                />
              </div>
            )}
          </div>

          {/* Scrollable Message Stream */}
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {viewMode === "dm" ? (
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
                    <div key={m.id} className="group flex items-start gap-3 rounded-md p-2 hover:bg-[#f4f9f5] dark:hover:bg-[#0A140D]">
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
                          {isMe && (
                            <button
                              type="button"
                              onClick={() => deleteDmMsg(m.id)}
                              className="opacity-0 group-hover:opacity-100 text-rose-500 p-1 hover:bg-rose-500/10 rounded"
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
                    </div>
                  );
                })
              )
            ) : posts.length === 0 ? (
              <div className="py-16 text-center text-xs text-[#789582]">
                No messages in #{activeChannelObj.label} yet. Type below to ask experts or start discussing!
              </div>
            ) : (
              posts.map((post) => {
                const isMine = post.farmerId === myId || Boolean(adminSession);
                const threadOpen = openThreadId === post.id || post.replies.length > 0;
                return (
                  <div key={post.id} className="group rounded-md border border-transparent p-2.5 hover:border-[#164028] hover:bg-[#f4f9f5] dark:hover:bg-[#09120C]">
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
                                <ShieldCheck className="h-2.5 w-2.5" /> EXPERT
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
                              onClick={() => apiRequest(`/api/advisory/community/posts/${post.id}/upvote`, { method: "POST" }).then(loadChannelPosts)}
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
                            {post.farmerId > 0 && post.farmerId !== myId && (
                              <button
                                type="button"
                                onClick={() => startDmWithAuthor(post.farmerId, post.authorName)}
                                className="inline-flex items-center gap-1 rounded bg-[#143B25]/70 px-2 py-0.5 text-[10px] font-bold text-[#A5F02F] hover:bg-[#19C765] hover:text-black"
                                title="Private 1-on-1 Chat"
                              >
                                DM
                              </button>
                            )}
                            {isMine && post.farmerId > 0 && (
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
                              <div key={rep.id} className="text-xs">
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
                            ))}

                            {(token || adminSession) && (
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
                  </div>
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
              placeholder={
                viewMode === "dm" && activePeer
                  ? `Message @${activePeer.name} privately...`
                  : `Message #${activeChannelObj.label} (press Enter to send)...`
              }
              className="h-9 flex-1 rounded-sm border border-[#c8ded0] bg-white px-3 text-xs text-[#0D2414] outline-none focus:border-[#19C765] dark:border-[#164028] dark:bg-black dark:text-white"
            />

            {composerPhoto && (
              <span className="rounded bg-[#143B25] px-2 py-1 text-[10px] font-bold text-[#A5F02F]">
                Photo ✓
              </span>
            )}

            <button
              type="submit"
              disabled={sending || (viewMode === "dm" && !activePeer)}
              className="btn-lime h-9 min-h-0 px-4 text-xs"
            >
              <Send className="h-3.5 w-3.5" />
              {sending ? "..." : "Send"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
