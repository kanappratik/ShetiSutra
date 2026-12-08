"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Camera,
  CheckCircle2,
  Hash,
  MapPin,
  MessageSquarePlus,
  Search,
  Send,
  ShieldCheck,
  ThumbsUp,
  Users,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, pickL10n } from "@/lib/i18n";

interface ReplyItem {
  id: number;
  postId: number;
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

const CHANNELS = [
  { id: "all", label: "all-channels", desc: "Every discussion across ShetiSutra" },
  { id: "ask-experts", label: "ask-agri-experts", desc: "Get KVK & Agronomy Specialist advice" },
  { id: "crop-problems", label: "crop-problems", desc: "Upload pest, blight & leaf symptoms" },
  { id: "general-farming", label: "general-farming", desc: "Share harvest wins & farm experiences" },
  { id: "local-district", label: "local-district-talk", desc: "District weather, mandi & water talks" },
  { id: "natural-organic", label: "natural-and-organic", desc: "Jeevamrit, bio-inputs & residue-free" },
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

export default function FarmerCommunityPage() {
  const { farmer, token, adminSession, lang } = useAuth();
  const [channel, setChannel] = useState("all");
  const [districtFilter, setDistrictFilter] = useState("");
  const [search, setSearch] = useState("");
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(false);

  // New Thread Composer
  const [composeOpen, setComposeOpen] = useState(false);
  const [postChannel, setPostChannel] = useState("ask-experts");
  const [postCrop, setPostCrop] = useState(farmer?.primaryCrop || "onion");
  const [postTitle, setPostTitle] = useState("");
  const [postContent, setPostContent] = useState("");
  const [postPhoto, setPostPhoto] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const p = new URLSearchParams(window.location.search);
    const qCh = p.get("channel");
    const qCrop = p.get("crop");
    const qTitle = p.get("title");
    const qNotes = p.get("notes");
    if (qCh) {
      setChannel(qCh);
      setPostChannel(qCh);
    }
    if (qCrop) setPostCrop(qCrop);
    if (qTitle || qNotes) {
      setComposeOpen(true);
      if (qTitle) setPostTitle(qTitle);
      if (qNotes) setPostContent(qNotes);
    }
  }, []);

  const loadPosts = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (channel !== "all") qs.set("channel", channel);
      if (districtFilter.trim()) qs.set("district", districtFilter.trim());
      if (search.trim()) qs.set("q", search.trim());
      const rows = await apiRequest<CommunityPost[]>(`/api/advisory/community/posts?${qs.toString()}`);
      setPosts(rows || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load community discussions.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPosts().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel, districtFilter]);

  const submitPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token && !adminSession) {
      setError("Please sign in to post in Farmer Community.");
      return;
    }
    setPosting(true);
    setError("");
    try {
      await apiRequest("/api/advisory/community/posts", {
        method: "POST",
        body: JSON.stringify({
          channel: postChannel,
          authorName: adminSession?.name || farmer?.name || "Farmer",
          district: farmer?.district || "Pune",
          crop: postCrop,
          title: postTitle.trim(),
          content: postContent.trim(),
          imageDataUrl: postPhoto,
        }),
      });
      setPostTitle("");
      setPostContent("");
      setPostPhoto(null);
      setComposeOpen(false);
      setChannel(postChannel);
      await loadPosts();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not publish post.");
    } finally {
      setPosting(false);
    }
  };

  const sendReply = async (postId: number) => {
    const text = (replyDrafts[postId] || "").trim();
    if (!text) return;
    if (!token && !adminSession) {
      setError("Please sign in to reply.");
      return;
    }
    try {
      await apiRequest(`/api/advisory/community/posts/${postId}/replies`, {
        method: "POST",
        body: JSON.stringify({
          authorName: adminSession?.name || farmer?.name || "Farmer",
          content: text,
          asExpert: Boolean(adminSession),
        }),
      });
      setReplyDrafts((prev) => ({ ...prev, [postId]: "" }));
      await loadPosts();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not post reply.");
    }
  };

  const toggleUpvote = async (postId: number) => {
    if (!token && !adminSession) return;
    try {
      await apiRequest(`/api/advisory/community/posts/${postId}/upvote`, { method: "POST" });
      await loadPosts();
    } catch {
      // ignore
    }
  };

  const toggleResolved = async (postId: number) => {
    if (!token && !adminSession) return;
    try {
      await apiRequest(`/api/advisory/community/posts/${postId}/resolve`, { method: "POST" });
      await loadPosts();
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#19C765]">
            <Users className="h-3.5 w-3.5" />
            Farmer Community &amp; Expert Connect
          </span>
          <h1 className="text-2xl font-extrabold text-[#0D2414] dark:text-white">
            ShetiSutra Kisan Chaupal (Channels &amp; Experts)
          </h1>
          <p className="text-xs text-[#4F6B57] dark:text-[#98B4A0]">
            Ask agricultural experts, upload crop problems, share field experiences, and discuss district issues together.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setComposeOpen((v) => !v)}
          className="btn-lime text-xs"
        >
          <MessageSquarePlus className="h-4 w-4" />
          {composeOpen ? "Close Composer" : "Ask Question / Share Post"}
        </button>
      </div>

      {error && (
        <div className="rounded-md border border-rose-500/40 bg-rose-500/10 p-3 text-xs font-semibold text-rose-500">
          {error}
        </div>
      )}

      {/* Discord-Style 2-Pane Channels + Thread Feed */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left Server Channels Sidebar */}
        <aside className="card space-y-3 p-3.5 lg:col-span-3 h-fit">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#789582]">
            Community Channels
          </div>
          <div className="space-y-1">
            {CHANNELS.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => setChannel(ch.id)}
                className={`w-full rounded-sm px-2.5 py-2 text-left transition ${
                  channel === ch.id
                    ? "bg-[#A5F02F] text-black font-extrabold"
                    : "text-[#36503e] hover:bg-[#eef6f0] dark:text-[#C4D6CA] dark:hover:bg-[#0C1911]"
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <Hash className="h-3.5 w-3.5 shrink-0" />
                  <span>{ch.label}</span>
                </div>
                <div className={`text-[10px] mt-0.5 ${channel === ch.id ? "text-black/75" : "text-[#789582]"}`}>
                  {ch.desc}
                </div>
              </button>
            ))}
          </div>

          <div className="border-t border-[#c8ded0] pt-3 space-y-2 dark:border-[#163621]">
            <label className="block text-[10px] font-bold uppercase text-[#789582]">Filter by District</label>
            <input
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              placeholder="e.g. Nashik, Sangli, Pune"
              className="input h-8 min-h-0 text-xs"
            />
          </div>
        </aside>

        {/* Right Feed & Composer */}
        <div className="space-y-4 lg:col-span-9">
          {composeOpen && (
            <form onSubmit={submitPost} className="card space-y-3 border-[#19C765]/50">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-[#0D2414] dark:text-white">
                  Post to Community Channel
                </h2>
                {!token && !adminSession && (
                  <Link href="/login" className="text-xs font-bold text-[#19C765] underline">
                    Sign in to publish
                  </Link>
                )}
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <select className="input text-xs" value={postChannel} onChange={(e) => setPostChannel(e.target.value)}>
                  {CHANNELS.filter((c) => c.id !== "all").map((c) => (
                    <option key={c.id} value={c.id}>#{c.label}</option>
                  ))}
                </select>
                <select className="input text-xs" value={postCrop} onChange={(e) => setPostCrop(e.target.value)}>
                  {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
                </select>
              </div>

              <input
                required
                className="input text-xs"
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder="Topic title (e.g. Purple spots on onion leaves after rain — what spray?)"
              />

              <textarea
                required
                rows={3}
                className="input text-xs"
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                placeholder="Describe your crop problem, stage, district weather, or experience..."
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="btn-secondary cursor-pointer min-h-0 px-3 py-1.5 text-xs">
                  <Camera className="h-3.5 w-3.5" />
                  {postPhoto ? "Photo Attached ✓" : "Upload Crop Problem Photo"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setPostPhoto(await compressPhoto(f));
                    }}
                  />
                </label>

                <button type="submit" disabled={posting} className="btn-lime min-h-0 px-4 py-2 text-xs">
                  <Send className="h-3.5 w-3.5" />
                  {posting ? "Publishing..." : "Post & Get Expert Help"}
                </button>
              </div>
            </form>
          )}

          {/* Search Feed */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadPosts();
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#789582]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search crop problems, expert replies, or district topics..."
                className="input h-9 min-h-0 pl-9 text-xs"
              />
            </div>
            <button type="submit" className="btn-secondary h-9 min-h-0 px-4 text-xs">
              Search
            </button>
          </form>

          {loading ? (
            <div className="card p-6 text-center text-xs text-[#789582]">Loading discussions...</div>
          ) : posts.length === 0 ? (
            <div className="card p-6 text-center text-xs text-[#789582]">
              No discussions match this filter yet. Click &ldquo;Ask Question / Share Post&rdquo; to start one!
            </div>
          ) : (
            <div className="space-y-4">
              {posts.map((post) => (
                <article key={post.id} className="card space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="rounded-sm bg-[#143B25] px-2 py-0.5 font-bold text-[#A5F02F]">
                          #{post.channel}
                        </span>
                        {post.crop && (
                          <span className="rounded-sm border border-[#19C765]/30 px-2 py-0.5 font-bold capitalize text-[#19C765]">
                            {post.crop}
                          </span>
                        )}
                        {post.district && (
                          <span className="inline-flex items-center gap-0.5 text-[#789582]">
                            <MapPin className="h-3 w-3" /> {post.district}
                          </span>
                        )}
                        {post.resolved && (
                          <span className="inline-flex items-center gap-1 rounded-sm bg-[#19C765]/20 px-2 py-0.5 font-bold text-[#19C765]">
                            <CheckCircle2 className="h-3 w-3" /> Solved
                          </span>
                        )}
                      </div>

                      <h3 className="text-base font-extrabold text-[#0D2414] dark:text-white">{post.title}</h3>
                      <div className="text-[11px] text-[#789582]">
                        Posted by <strong className="text-[#0D2414] dark:text-[#C4D6CA]">{post.authorName}</strong> •{" "}
                        {new Date(post.createdAt).toLocaleString()}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleUpvote(post.id)}
                        className="inline-flex items-center gap-1 rounded-sm border border-[#19C765]/40 bg-[#f4f9f5] px-2.5 py-1 text-xs font-bold text-[#15803d] hover:border-[#A5F02F] dark:bg-[#07180d] dark:text-[#A5F02F]"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" /> {post.upvotes}
                      </button>
                      {(farmer?.id === post.farmerId || adminSession) && (
                        <button
                          type="button"
                          onClick={() => toggleResolved(post.id)}
                          className="rounded-sm border border-[#c8ded0] px-2 py-1 text-[11px] font-bold text-[#36503e] hover:border-[#19C765] dark:border-[#163621] dark:text-[#C4D6CA]"
                        >
                          {post.resolved ? "Reopen" : "Mark Solved"}
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-[#36503e] dark:text-[#DCE9E0]">{post.content}</p>

                  {post.imageDataUrl && (
                    <img
                      src={post.imageDataUrl}
                      alt={post.title}
                      className="max-h-64 rounded-md border border-[#163621] object-cover"
                    />
                  )}

                  {/* Threaded Expert & Farmer Replies */}
                  <div className="space-y-2 border-t border-[#c8ded0] pt-3 dark:border-[#163621]">
                    <div className="text-[11px] font-bold uppercase text-[#789582]">
                      Replies ({post.replies.length})
                    </div>
                    {post.replies.map((rep) => (
                      <div
                        key={rep.id}
                        className={`rounded-md border p-2.5 text-xs ${
                          rep.expertVerified
                            ? "border-[#19C765]/50 bg-[#eef6f0] dark:border-[#19C765]/40 dark:bg-[#07180d]"
                            : "border-[#c8ded0] bg-[#f8fcf9] dark:border-[#163621] dark:bg-[#050805]"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-bold">
                          <span className="text-[#0D2414] dark:text-white">{rep.authorName}</span>
                          {rep.expertVerified && (
                            <span className="inline-flex items-center gap-0.5 rounded-sm bg-[#A5F02F] px-1.5 py-0.5 text-[10px] font-extrabold text-black">
                              <ShieldCheck className="h-3 w-3" /> EXPERT
                            </span>
                          )}
                        </div>
                        <p className="mt-1 leading-relaxed text-[#36503e] dark:text-[#C4D6CA]">{rep.content}</p>
                      </div>
                    ))}

                    {(token || adminSession) && (
                      <div className="flex gap-2 pt-1">
                        <input
                          value={replyDrafts[post.id] || ""}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                          placeholder={`Reply to #${post.channel}...`}
                          className="input h-8 min-h-0 flex-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => sendReply(post.id)}
                          className="btn-lime h-8 min-h-0 px-3 text-xs"
                        >
                          Reply
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
