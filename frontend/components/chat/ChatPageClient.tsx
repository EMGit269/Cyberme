"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import { createConversation, getBootstrap, getConversation, sendMessage } from "@/lib/api";
import { buildConversationSeed, clearActiveConversationId, getActiveConversationId, setActiveConversationId } from "@/lib/session";
import type { CyberAvatar, PersonaSnapshot } from "@/lib/cyberme";
import type { ConversationDetail, ConversationSummary, Message } from "@/lib/types";

type ChatState = {
  conversations: ConversationSummary[];
  activeConversation: ConversationDetail | null;
  quickPrompts: string[];
};

type ChatTimelineItem =
  | { type: "timestamp"; key: string; label: string }
  | { type: "message"; key: string; message: Message };

const initialState: ChatState = {
  conversations: [],
  activeConversation: null,
  quickPrompts: []
};

const TIMESTAMP_INTERVAL_MS = 15 * 60 * 1000;

export function ChatPageClient() {
  const [state, setState] = useState<ChatState>(initialState);
  const [composerValue, setComposerValue] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [persona, setPersona] = useState<PersonaSnapshot | null>(null);
  const [avatarProfile, setAvatarProfile] = useState<CyberAvatar | null>(null);
  const messageScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const seed = buildConversationSeed();
    setPersona(seed?.persona || null);
    setAvatarProfile(seed?.avatarProfile || null);

    startTransition(() => {
      void bootstrapChat(seed);
    });
  }, []);

  useEffect(() => {
    const node = messageScrollRef.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [state.activeConversation?.messages]);

  const activeConversationId = state.activeConversation?.id || "";
  const timelineItems = useMemo(
    () => buildChatTimeline(state.activeConversation?.messages || []),
    [state.activeConversation?.messages]
  );

  async function bootstrapChat(seed: ReturnType<typeof buildConversationSeed>) {
    try {
      const payload = await getBootstrap();
      const quickPrompts = payload.quickPrompts || [];
      const allConversations = payload.conversations || [];
      const storedActiveId = getActiveConversationId();

      if (!seed) {
        setState({
          conversations: allConversations,
          activeConversation: payload.conversation || null,
          quickPrompts
        });
        return;
      }

      let nextConversation: ConversationDetail | null = null;
      const matchedSummary = allConversations.find((item) => item.friendId === seed.friendId) || null;

      if (storedActiveId) {
        try {
          const activePayload = await getConversation(storedActiveId);
          if (activePayload.conversation.friendId === seed.friendId) {
            nextConversation = activePayload.conversation;
          } else {
            clearActiveConversationId();
          }
        } catch {
          clearActiveConversationId();
        }
      }

      if (!nextConversation && matchedSummary) {
        const payloadByFriend = await getConversation(matchedSummary.id);
        nextConversation = payloadByFriend.conversation;
      }

      if (!nextConversation) {
        const created = await createConversation({
          friendId: seed.friendId,
          label: seed.label,
          name: seed.name,
          avatar: seed.avatar,
          statusText: seed.statusText
        });
        nextConversation = created.conversation;
      }

      setActiveConversationId(nextConversation.id);
      setState({
        conversations: upsertSummary(allConversations, toSummary(nextConversation)),
        activeConversation: nextConversation,
        quickPrompts
      });
    } catch (loadError) {
      setError(toErrorMessage(loadError));
    }
  }

  async function refreshConversation(conversationId: string) {
    setError("");
    try {
      const payload = await getConversation(conversationId);
      setState((current) => ({
        ...current,
        conversations: upsertSummary(current.conversations, payload.summary),
        activeConversation: payload.conversation
      }));
      setActiveConversationId(conversationId);
    } catch (selectionError) {
      setError(toErrorMessage(selectionError));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeConversationId || !composerValue.trim()) return;

    const text = composerValue.trim();
    setComposerValue("");
    setError("");

    setState((current) => {
      if (!current.activeConversation) return current;
      return {
        ...current,
        activeConversation: {
          ...current.activeConversation,
          messages: [...current.activeConversation.messages, { role: "user", text, createdAt: new Date().toISOString() }]
        }
      };
    });

    try {
      const payload = await sendMessage(activeConversationId, text);
      setState((current) => ({
        ...current,
        conversations: upsertSummary(current.conversations, payload.summary),
        activeConversation: payload.conversation
      }));
    } catch (sendError) {
      setComposerValue(text);
      setError(toErrorMessage(sendError));
      await refreshConversation(activeConversationId);
    }
  }

  return (
    <main className="console-screen">
      <section className="console-page-shell">
        <header className="console-page-topbar">
          <Link className="console-back-link" href="/today">
            返回主界面
          </Link>
        </header>

        <section className="console-shell">
          <section className="console-main" style={{ width: "100%" }}>
            {persona && avatarProfile ? (
              <section className="persona-banner">
                <div className="persona-banner-visual">
                  <Image alt={avatarProfile.archetype_name} src={avatarProfile.avatar_image} width={120} height={120} />
                </div>
                <div className="persona-banner-copy">
                  <p className="console-kicker">当前对话角色</p>
                  <h2>{avatarProfile.display_name}</h2>
                  <p>{avatarProfile.status_line}</p>
                  <div className="persona-tag-row">
                    {persona.preference_tags.slice(0, 5).map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                </div>
              </section>
            ) : null}

            <header className="console-header">
              <div>
                <p className="console-kicker">常驻会话</p>
                <h2>{state.activeConversation?.label || avatarProfile?.display_name || "CyberMe"}</h2>
                <p>{state.activeConversation?.statusText || "这里会一直保留你和当前虚拟角色的对话。"}</p>
              </div>
              <Link
                className={activeConversationId ? "console-link" : "console-link is-disabled"}
                href={activeConversationId ? `/map?conversationId=${encodeURIComponent(activeConversationId)}` : "/map"}
              >
                打开地图规划
              </Link>
            </header>

            {error ? <section className="console-error">{error}</section> : null}

            <div className="message-scroll-region" ref={messageScrollRef}>
              <section className="message-stack">
                {timelineItems.length ? (
                  timelineItems.map((item) =>
                    item.type === "timestamp" ? (
                      <div className="message-time-divider" key={item.key}>
                        <span>{item.label}</span>
                      </div>
                    ) : (
                      <article
                        key={item.key}
                        className={item.message.role === "user" ? "message-card is-user" : "message-card"}
                      >
                        <div className="message-meta">
                          <span>{item.message.role === "user" ? "你" : state.activeConversation?.label || "CyberMe"}</span>
                        </div>
                        <p>{item.message.text}</p>
                      </article>
                    )
                  )
                ) : (
                  <div className="console-empty large">会话已建立，发一条消息开始对话。</div>
                )}
              </section>
            </div>

            <div className="chat-bottom-rail">
              <div className="quick-prompt-bar">
                {state.quickPrompts.map((prompt) => (
                  <button key={prompt} type="button" onClick={() => setComposerValue(prompt)}>
                    {prompt}
                  </button>
                ))}
              </div>

              <form className="composer-shell" onSubmit={handleSubmit}>
                <textarea
                  className="composer-textarea"
                  placeholder="输入消息，开始对话"
                  rows={3}
                  value={composerValue}
                  onChange={(event) => setComposerValue(event.target.value)}
                />
                <button
                  className="console-action strong"
                  disabled={pending || !activeConversationId || !composerValue.trim()}
                  type="submit"
                >
                  发送
                </button>
              </form>
            </div>
          </section>
        </section>
      </section>
    </main>
  );
}

function toSummary(conversation: ConversationDetail): ConversationSummary {
  return {
    id: conversation.id,
    name: conversation.name,
    avatar: conversation.avatar,
    label: conversation.label,
    friendId: conversation.friendId,
    statusText: conversation.statusText,
    updatedAt: conversation.updatedAt,
    lastMessage: conversation.messages.at(-1)?.text || ""
  };
}

function upsertSummary(items: ConversationSummary[], summary: ConversationSummary) {
  const next = items.filter((item) => item.id !== summary.id);
  return [summary, ...next].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

function buildChatTimeline(messages: Message[]) {
  const items: ChatTimelineItem[] = [];
  let lastTimestampMs: number | null = null;

  messages.forEach((message, index) => {
    const currentMs = Date.parse(message.createdAt);
    if (Number.isFinite(currentMs) && (lastTimestampMs === null || currentMs - lastTimestampMs >= TIMESTAMP_INTERVAL_MS)) {
      items.push({
        type: "timestamp",
        key: `timestamp-${currentMs}-${index}`,
        label: formatTimelineTimestamp(currentMs)
      });
      lastTimestampMs = currentMs;
    }

    items.push({
      type: "message",
      key: `${message.createdAt}-${index}`,
      message
    });
  });

  return items;
}

function formatTimelineTimestamp(value: number) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((startOfToday.getTime() - startOfTarget.getTime()) / 86400000);
  const timeLabel = new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(date);

  if (diffDays === 0) {
    return timeLabel;
  }

  if (diffDays === 1) {
    return `昨天 ${timeLabel}`;
  }

  if (diffDays > 1 && diffDays < 7) {
    const weekday = new Intl.DateTimeFormat("zh-CN", { weekday: "long" }).format(date);
    return `${weekday} ${timeLabel}`;
  }

  if (date.getFullYear() === now.getFullYear()) {
    const dateLabel = new Intl.DateTimeFormat("zh-CN", {
      month: "2-digit",
      day: "2-digit"
    }).format(date);
    return `${dateLabel} ${timeLabel}`;
  }

  const dateLabel = new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
  return `${dateLabel} ${timeLabel}`;
}

function toErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "请求失败";
}
