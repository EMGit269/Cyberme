"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import {
  createConversation,
  deleteConversation,
  getBootstrap,
  getConversation,
  renameConversation,
  sendMessage
} from "@/lib/api";
import { buildConversationSeed, clearActiveConversationId, getActiveConversationId, setActiveConversationId } from "@/lib/session";
import type { CyberAvatar, PersonaSnapshot } from "@/lib/cyberme";
import type { ConversationDetail, ConversationSummary, Message } from "@/lib/types";

type ChatState = {
  conversations: ConversationSummary[];
  activeConversation: ConversationDetail | null;
  quickPrompts: string[];
  runtimeConfigured: boolean;
  runtimeModel: string;
};

type ChatTimelineItem =
  | { type: "timestamp"; key: string; label: string }
  | { type: "message"; key: string; message: Message };

const initialState: ChatState = {
  conversations: [],
  activeConversation: null,
  quickPrompts: [],
  runtimeConfigured: false,
  runtimeModel: ""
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
  const currentSeed = buildConversationSeed();
  const activeMatchesPersona = Boolean(
    persona &&
    avatarProfile &&
    state.activeConversation &&
    state.activeConversation.friendId === currentSeed?.friendId
  );

  const timelineItems = useMemo(
    () => buildChatTimeline(state.activeConversation?.messages || []),
    [state.activeConversation?.messages]
  );

  async function bootstrapChat(seed: ReturnType<typeof buildConversationSeed>) {
    try {
      const payload = await getBootstrap();
      const existingActiveId = getActiveConversationId();
      let nextConversation = payload.conversation || null;
      let nextConversations = payload.conversations || [];

      if (existingActiveId) {
        try {
          const activePayload = await getConversation(existingActiveId);
          nextConversation = activePayload.conversation;
        } catch {
          clearActiveConversationId();
        }
      } else if (!nextConversations.length && seed) {
        const created = await createConversation({
          friendId: seed.friendId,
          label: seed.label,
          name: seed.name,
          avatar: seed.avatar,
          statusText: seed.statusText
        });
        nextConversation = created.conversation;
        nextConversations = [created.summary];
        setActiveConversationId(created.conversation.id);
      }

      setState({
        conversations: nextConversations,
        activeConversation: nextConversation,
        quickPrompts: payload.quickPrompts || [],
        runtimeConfigured: Boolean(payload.runtime?.configured),
        runtimeModel: payload.runtime?.model || ""
      });

      if (nextConversation?.id) {
        setActiveConversationId(nextConversation.id);
      }
    } catch (loadError) {
      setError(toErrorMessage(loadError));
    }
  }

  async function selectConversation(conversationId: string) {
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

  async function handleCreateConversation() {
    setError("");
    try {
      const friendId = window.prompt("输入 8 位好友 ID，留空则随机生成", "")?.trim() || "";
      const payload = await createConversation({ friendId });
      setState((current) => ({
        ...current,
        conversations: upsertSummary(current.conversations, payload.summary),
        activeConversation: payload.conversation
      }));
      setActiveConversationId(payload.conversation.id);
    } catch (creationError) {
      setError(toErrorMessage(creationError));
    }
  }

  async function handleRenameConversation(conversation: ConversationSummary) {
    const nextLabel = window.prompt("输入新的会话名称", conversation.label || conversation.name)?.trim();
    if (!nextLabel) return;

    setError("");
    try {
      const payload = await renameConversation(conversation.id, nextLabel);
      setState((current) => ({
        ...current,
        conversations: upsertSummary(current.conversations, payload.summary),
        activeConversation: current.activeConversation?.id === conversation.id ? payload.conversation : current.activeConversation
      }));
    } catch (renameError) {
      setError(toErrorMessage(renameError));
    }
  }

  async function handleDeleteConversation(conversation: ConversationSummary) {
    const label = conversation.label || conversation.name;
    const confirmed = window.confirm(`删除会话“${label}”？`);
    if (!confirmed) return;

    setError("");
    try {
      const payload = await deleteConversation(conversation.id);
      const nextConversation = payload.conversation || null;

      setState((current) => ({
        ...current,
        conversations: payload.conversations || current.conversations.filter((item) => item.id !== conversation.id),
        activeConversation: nextConversation
      }));

      if (nextConversation?.id) {
        setActiveConversationId(nextConversation.id);
      } else {
        clearActiveConversationId();
      }
    } catch (deleteError) {
      setError(toErrorMessage(deleteError));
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
          messages: [
            ...current.activeConversation.messages,
            { role: "user", text, createdAt: new Date().toISOString() }
          ]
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
      await selectConversation(activeConversationId);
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
          <aside className="console-sidebar">
            <div className="console-sidebar-head">
              <p className="console-kicker">CYBERME / CONVERSATIONS</p>
              <h1>赛博分身对话</h1>
              <button className="console-action" type="button" onClick={handleCreateConversation}>
                新建会话
              </button>
            </div>

            <div className="console-runtime">
              <span className={state.runtimeConfigured ? "status-dot is-online" : "status-dot"} />
              <span>{state.runtimeConfigured ? `模型已连接 ${state.runtimeModel}` : "后端尚未配置模型 Key"}</span>
            </div>

            <div className="console-list">
              {state.conversations.length ? (
                state.conversations.map((conversation) => (
                  <button
                    key={conversation.id}
                    className={conversation.id === activeConversationId ? "console-item is-active" : "console-item"}
                    type="button"
                    onClick={() => selectConversation(conversation.id)}
                  >
                    <span className="console-avatar">{conversation.avatar}</span>
                    <span className="console-item-copy">
                      <strong>{conversation.label || conversation.name}</strong>
                      <span>{conversation.lastMessage || conversation.statusText || `ID ${conversation.friendId}`}</span>
                    </span>
                    <span className="console-item-tools">
                      <span
                        className="console-tool"
                        role="button"
                        tabIndex={0}
                        onClick={(event) => {
                          event.stopPropagation();
                          void handleRenameConversation(conversation);
                        }}
                      >
                        改名
                      </span>
                      <span
                        className="console-tool is-danger"
                        role="button"
                        tabIndex={0}
                        onClick={(event) => {
                          event.stopPropagation();
                          void handleDeleteConversation(conversation);
                        }}
                      >
                        删除
                      </span>
                    </span>
                  </button>
                ))
              ) : (
                <div className="console-empty">还没有会话。先创建一个好友分身。</div>
              )}
            </div>
          </aside>

          <section className="console-main">
            {activeMatchesPersona && persona && avatarProfile ? (
              <section className="persona-banner">
                <div className="persona-banner-visual">
                  <Image alt={avatarProfile.archetype_name} src={avatarProfile.avatar_image} width={120} height={120} />
                </div>
                <div className="persona-banner-copy">
                  <p className="console-kicker">LINKED PERSONA</p>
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
                <p className="console-kicker">ACTIVE CHAT</p>
                <h2>{state.activeConversation?.label || "请选择一个会话"}</h2>
                <p>{state.activeConversation?.statusText || "完成问卷后可自动绑定你的 CyberMe 分身。"}</p>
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
                  <div className="console-empty large">会话已创建，发一条消息开始对话。</div>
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
                  placeholder="输入消息，和你的 CyberMe 开始对话"
                  rows={3}
                  value={composerValue}
                  onChange={(event) => setComposerValue(event.target.value)}
                />
                <button className="console-action strong" disabled={pending || !activeConversationId || !composerValue.trim()} type="submit">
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
