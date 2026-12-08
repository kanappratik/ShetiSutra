"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Archive,
  CheckCircle2,
  Hash,
  Lock,
  MessageSquare,
  Pin,
  Plus,
  RefreshCw,
  Trash2,
  Unlock,
  Users,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { LoadingSpinner } from "@/components/ui/loading-animation";

interface CommunityChannel {
  id: number;
  slug: string;
  name: string;
  description: string;
  category: string;
  createdByName: string;
  createdByRole: string;
  pinned: boolean;
  locked: boolean;
  archived: boolean;
  postCount: number;
}

interface CommunityPost {
  id: number;
  channel: string;
  authorName: string;
  authorRole: string;
  crop?: string | null;
  title: string;
  content: string;
  upvotes: number;
  resolved: boolean;
  replyCount: number;
  createdAt: string;
}

const CATEGORIES = [
  { id: "general", label: "General Farming" },
  { id: "crop-help", label: "Crop Problems & Pests" },
  { id: "regional", label: "District & Mandi" },
  { id: "organic", label: "Organic / Natural" },
  { id: "irrigation", label: "Water & Drip" },
  { id: "expert-qa", label: "Expert Q&A" },
];

export function AdminCommunityManager() {
  const [channels, setChannels] = useState<CommunityChannel[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>("all");
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmDeleteSlug, setConfirmDeleteSlug] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create Community Dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("general");
  const [description, setDescription] = useState("");
  const [pinned, setPinned] = useState(true);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [chList, postList] = await Promise.all([
        apiRequest<CommunityChannel[]>("/api/advisory/community/channels?includeArchived=true"),
        apiRequest<CommunityPost[]>(
          selectedSlug === "all"
            ? "/api/advisory/community/posts"
            : `/api/advisory/community/posts?channel=${encodeURIComponent(selectedSlug)}`
        ),
      ]);
      setChannels(chList || []);
      setPosts(postList || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load communities.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSlug]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const created = await apiRequest<CommunityChannel>("/api/advisory/community/channels", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          category,
          description: description.trim() || "Official ShetiSutra Farmer Community",
          pinned,
        }),
      });
      setName("");
      setDescription("");
      setCreateOpen(false);
      setNotice(`Created community #${created.name}.`);
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create community.");
    } finally {
      setBusy(false);
    }
  };

  const patchChannel = async (slug: string, body: Record<string, unknown>, msg: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/advisory/community/channels/${slug}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      setNotice(msg);
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update community.");
    } finally {
      setBusy(false);
    }
  };

  const deleteChannel = async (slug: string) => {
    if (confirmDeleteSlug !== slug) {
      setConfirmDeleteSlug(slug);
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/advisory/community/channels/${slug}`, { method: "DELETE" });
      setConfirmDeleteSlug(null);
      if (selectedSlug === slug) setSelectedSlug("all");
      setNotice(`Deleted community #${slug} and its posts.`);
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete community.");
    } finally {
      setBusy(false);
    }
  };

  const toggleResolvePost = async (postId: number) => {
    try {
      await apiRequest(`/api/advisory/community/posts/${postId}/resolve`, { method: "POST" });
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update post.");
    }
  };

  const deletePost = async (postId: number) => {
    try {
      await apiRequest(`/api/advisory/community/posts/${postId}`, { method: "DELETE" });
      setNotice(`Removed post #${postId}.`);
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete post.");
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-extrabold text-[#0D2414] dark:text-white">
            <Users className="h-4 w-4 text-[#19C765]" />
            Community Channels &amp; Post Moderation
          </h2>
          <p className="text-xs text-[#4F6B57] dark:text-[#98B4A0]">
            Create new communities, pin/lock/archive channels, and moderate farmer discussions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-3.5 w-3.5" />
                Create New Community
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Community</DialogTitle>
                <DialogDescription>
                  Launch a new community channel visible to all ShetiSutra farmers.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreate} className="mt-3 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-bold">Community Name *</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Drip Irrigation Support"
                    required
                    className="input text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="input text-xs"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Description</label>
                  <input
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="What topics should farmers discuss here?"
                    className="input text-xs"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={pinned}
                    onChange={(e) => setPinned(e.target.checked)}
                  />
                  Pin channel at the top of Community Hub
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={busy || !name.trim()}>
                    {busy ? "Creating..." : "Create Community"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>

          <Button type="button" variant="outline" size="sm" onClick={loadData} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Link href="/community" className="btn-secondary min-h-0 px-3 py-1.5 text-xs">
            Open Live Chat
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs font-semibold text-rose-500">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-[#19C765]/50 bg-[#19C765]/10 p-2.5 text-xs font-semibold text-[#15803d] dark:text-[#A5F02F]">
          {notice}
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading communities and moderation feed..." compact />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left: Communities List */}
          <Card className="lg:col-span-5">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Communities ({channels.length})</CardTitle>
              <CardDescription>Click a community to filter posts or manage channel controls.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 max-h-[520px] overflow-y-auto">
              <button
                type="button"
                onClick={() => setSelectedSlug("all")}
                className={`flex w-full items-center justify-between rounded-md border p-2.5 text-left text-xs font-bold transition ${
                  selectedSlug === "all"
                    ? "border-[#19C765] bg-[#19C765]/10 text-[#0D2414] dark:text-[#A5F02F]"
                    : "border-[#c8ded0] hover:border-[#19C765] dark:border-[#163621]"
                }`}
              >
                <span>All Communities Feed</span>
                <Badge variant="secondary">{posts.length} posts</Badge>
              </button>

              {channels.map((ch) => (
                <motion.div
                  key={ch.slug}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`rounded-md border p-3 text-xs transition ${
                    selectedSlug === ch.slug
                      ? "border-[#19C765] bg-[#19C765]/10 dark:bg-[#0d2415]"
                      : "border-[#c8ded0] bg-[#f8fbf9] dark:border-[#163621] dark:bg-[#050906]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedSlug(ch.slug)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-1.5 font-extrabold text-[#0D2414] dark:text-white">
                        <Hash className="h-3.5 w-3.5 text-[#19C765]" />
                        <span>{ch.name}</span>
                        {ch.pinned && <Badge variant="default">Pinned</Badge>}
                        {ch.locked && <Badge variant="warning">Locked</Badge>}
                        {ch.archived && <Badge variant="destructive">Archived</Badge>}
                      </div>
                      <p className="mt-1 text-[11px] text-[#4F6B57] dark:text-[#98B4A0]">{ch.description}</p>
                      <div className="mt-1 text-[10px] text-[#789582]">
                        By {ch.createdByName} ({ch.createdByRole}) • {ch.postCount} posts
                      </div>
                    </button>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-[#c8ded0] pt-2 dark:border-[#163621]">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => patchChannel(ch.slug, { pinned: !ch.pinned }, `#${ch.name} ${ch.pinned ? "unpinned" : "pinned"}.`)}
                    >
                      <Pin className="h-3 w-3" />
                      {ch.pinned ? "Unpin" : "Pin"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => patchChannel(ch.slug, { locked: !ch.locked }, `#${ch.name} ${ch.locked ? "unlocked" : "locked"}.`)}
                    >
                      {ch.locked ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                      {ch.locked ? "Unlock" : "Lock"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => patchChannel(ch.slug, { archived: !ch.archived }, `#${ch.name} ${ch.archived ? "restored" : "archived"}.`)}
                    >
                      <Archive className="h-3 w-3" />
                      {ch.archived ? "Restore" : "Archive"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={busy}
                      onClick={() => deleteChannel(ch.slug)}
                    >
                      <Trash2 className="h-3 w-3" />
                      {confirmDeleteSlug === ch.slug ? "Confirm Delete" : "Delete"}
                    </Button>
                  </div>
                </motion.div>
              ))}
            </CardContent>
          </Card>

          {/* Right: Post Moderation Stream */}
          <Card className="lg:col-span-7">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <MessageSquare className="h-4 w-4 text-[#A5F02F]" />
                {selectedSlug === "all" ? "Recent Community Posts" : `Posts in #${selectedSlug}`} ({posts.length})
              </CardTitle>
              <CardDescription>Verify/resolve helpful answers or remove off-topic/spam posts.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 max-h-[520px] overflow-y-auto">
              {posts.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#789582]">
                  No posts in this selection yet.
                </div>
              ) : (
                posts.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-md border border-[#c8ded0] bg-[#f8fbf9] p-3 text-xs dark:border-[#163621] dark:bg-[#050805]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="secondary">#{p.channel}</Badge>
                        <strong className="text-[#0D2414] dark:text-white">{p.authorName}</strong>
                        {p.crop && <Badge variant="outline">{p.crop}</Badge>}
                        {p.resolved && <Badge variant="default">Solved</Badge>}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => toggleResolvePost(p.id)}
                        >
                          <CheckCircle2 className="h-3 w-3 text-[#19C765]" />
                          {p.resolved ? "Unresolve" : "Mark Solved"}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          onClick={() => deletePost(p.id)}
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
                        </Button>
                      </div>
                    </div>
                    <div className="mt-1.5 font-bold text-[#15803d] dark:text-[#A5F02F]">{p.title}</div>
                    <p className="mt-0.5 text-[#36503e] dark:text-[#C4D6CA]">{p.content}</p>
                    <div className="mt-1 text-[10px] text-[#789582]">
                      {new Date(p.createdAt).toLocaleString()} • {p.upvotes} upvotes • {p.replyCount} replies
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
