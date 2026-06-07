"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import { createConversation, getBootstrap, getConversation, sendMessage } from "@/lib/api";
import {
  generateMockFriendReply,
  getAddedFriendsWithDetails,
  getFriendChatHistory,
  getMockFriendById,
  saveFriendChatHistory,
  type AddedFriendWithDetails,
  type FriendChatMessage
} from "@/lib/cybermeSocial";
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

type FriendTimelineItem =
  | { type: "timestamp"; key: string; label: string }
  | { type: "message"; key: string; message: FriendChatMessage };

const initialState: ChatState = {
  conversations: [],
  activeConversation: null,
  quickPrompts: []
};

const TIMESTAMP_INTERVAL_MS = 15 * 60 * 1000;

export function ChatPageClient() {
  const searchParams = useSearchParams();
  const [state, setState] = useState<ChatState>(initialState);
  const [composerValue, setComposerValue] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [persona, setPersona] = useState<PersonaSnapshot | null>(null);
  const [avatarProfile, setAvatarProfile] = useState<CyberAvatar | null>(null);
  const [friendCards, setFriendCards] = useState<AddedFriendWithDetails[]>([]);
  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(null);
  const [selectedFriendMessages, setSelectedFriendMessages] = useState<FriendChatMessage[]>([]);
  const messageScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const seed = buildChatSeed(searchParams.get("friend"));
    setPersona(seed?.persona || null);
    setAvatarProfile(seed?.avatarProfile || null);
    setFriendCards(getAddedFriendsWithDetails());

    startTransition(() => {
      void bootstrapChat(seed);
    });
  }, [searchParams]);

  useEffect(() => {
    function syncFriendCards() {
      setFriendCards(getAddedFriendsWithDetails());
    }

    window.addEventListener("focus", syncFriendCards);
    window.addEventListener("storage", syncFriendCards);
    return () => {
      window.removeEventListener("focus", syncFriendCards);
      window.removeEventListener("storage", syncFriendCards);
    };
  }, []);

  useEffect(() => {
    const node = messageScrollRef.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
  }, [state.activeConversation?.messages]);

  const activeConversationId = state.activeConversation?.id || "";
  const selectedFriend = friendCards.find((friend) => friend.id === selectedFriendId) || null;
  const timelineItems = useMemo(
    () => buildChatTimeline(state.activeConversation?.messages || []),
    [state.activeConversation?.messages]
  );
  const friendTimelineItems = useMemo(
    () => buildFriendTimeline(selectedFriendMessages),
    [selectedFriendMessages]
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
    if (!composerValue.trim()) return;

    const text = composerValue.trim();
    setComposerValue("");
    setError("");

    if (selectedFriend) {
      const userMessage: FriendChatMessage = {
        id: `msg_${Date.now()}_user`,
        role: "user",
        text,
        createdAt: new Date().toISOString()
      };
      const replyMessage: FriendChatMessage = {
        id: `msg_${Date.now()}_friend`,
        role: "friend",
        text: generateMockFriendReply(selectedFriend, text, selectedFriendMessages),
        createdAt: new Date().toISOString()
      };

      const nextMessages = [...selectedFriendMessages, userMessage, replyMessage];
      setSelectedFriendMessages(nextMessages);
      saveFriendChatHistory(selectedFriend.id, nextMessages);
      setFriendCards(getAddedFriendsWithDetails());
      return;
    }

    if (!activeConversationId) return;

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

  function handleSelectFriend(friendId: string) {
    setSelectedFriendId(friendId);
    setSelectedFriendMessages(getFriendChatHistory(friendId));
    setError("");
  }

  function handleSelectCyberMe() {
    setSelectedFriendId(null);
    setSelectedFriendMessages([]);
    setError("");
  }

  const sidebarConversationCount = friendCards.length + 1;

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
            {persona && avatarProfile ? (
              <section className="persona-banner">
                <div className="persona-banner-visual">
                  <Image alt={avatarProfile.archetype_name} src={avatarProfile.avatar_image} width={120} height={120} />
                </div>
                <div className="persona-banner-copy">
                  <p className="console-kicker">虚拟人格</p>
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
                <p className="console-kicker">当前会话</p>
                <h2>{selectedFriend?.displayName || state.activeConversation?.label || avatarProfile?.display_name || "CyberMe"}</h2>
                <p>
                  {selectedFriend
                    ? `${selectedFriend.city} · ${selectedFriend.archetype} · ${selectedFriend.mood}`
                    : state.activeConversation?.statusText || "继续对话，整理今天的探索感受。"}
                </p>
              </div>
            </header>

            <section className="console-sidebar-head">
              <div className="card-heading">
                <h2>好友对话</h2>
                <span className="tag-pill">{sidebarConversationCount} 个</span>
              </div>
              {sidebarConversationCount ? (
                <div className="console-list">
                  <button
                    className={selectedFriendId === null ? "console-item is-active" : "console-item"}
                    type="button"
                    onClick={handleSelectCyberMe}
                  >
                    <span className="console-avatar">M</span>
                    <div className="console-item-copy">
                      <strong>{state.activeConversation?.label || avatarProfile?.display_name || "CyberMe"}</strong>
                      <span>虚拟人格对话</span>
                    </div>
                  </button>
                  {friendCards.map((friend) => {
                    return (
                      <button
                        className={friend.id === selectedFriendId ? "console-item is-active" : "console-item"}
                        key={friend.id}
                        type="button"
                        onClick={() => handleSelectFriend(friend.id)}
                      >
                        <span className="console-avatar">{friend.displayName.slice(0, 1)}</span>
                        <div className="console-item-copy">
                          <strong>{friend.displayName}</strong>
                          <span>{friend.archetype}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="console-empty">还没有添加好友。去好友页添加后，这里会直接显示对话卡片。</div>
              )}
            </section>
          </aside>

          <section className="console-main">
            {error ? <section className="console-error">{error}</section> : null}

            <div className="message-scroll-region" ref={messageScrollRef}>
              <section className="message-stack">
                {(selectedFriend ? friendTimelineItems : timelineItems).length ? (
                  (selectedFriend ? friendTimelineItems : timelineItems).map((item) =>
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
                          <span>
                            {item.message.role === "user"
                              ? "我"
                              : selectedFriend?.displayName || state.activeConversation?.label || "CyberMe"}
                          </span>
                        </div>
                        <p>{"text" in item.message ? item.message.text : item.message.text}</p>
                      </article>
                    )
                  )
                ) : (
                  <div className="console-empty large">
                    {selectedFriend ? "还没有和这位好友展开更多对话，发一条消息试试。" : "还没有消息，发出第一句话开始今天的对话。"}
                  </div>
                )}
              </section>
            </div>

            <div className="chat-bottom-rail">
              <form className="composer-shell" onSubmit={handleSubmit}>
                <textarea
                  className="composer-textarea"
                  placeholder={selectedFriend ? `和 ${selectedFriend.displayName} 说点什么...` : "输入你想说的话..."}
                  rows={3}
                  value={composerValue}
                  onChange={(event) => setComposerValue(event.target.value)}
                />
                <button
                  className="console-action strong"
                  disabled={(selectedFriend ? false : pending || !activeConversationId) || !composerValue.trim()}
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

function buildChatSeed(friendId: string | null) {
  if (friendId) {
    const friend = getMockFriendById(friendId);
    if (friend) {
      return {
        friendId: friend.id,
        label: friend.displayName,
        name: friend.displayName,
        avatar: friend.displayName.slice(0, 1).toUpperCase(),
        avatarName: friend.displayName,
        statusText: `${friend.city} · ${friend.archetype} · ${friend.mood}`,
        persona: null,
        avatarProfile: null
      };
    }
  }

  return buildConversationSeed();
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

function buildFriendTimeline(messages: FriendChatMessage[]) {
  const items: FriendTimelineItem[] = [];
  let lastTimestampMs: number | null = null;

  messages.forEach((message, index) => {
    const currentMs = Date.parse(message.createdAt);
    if (Number.isFinite(currentMs) && (lastTimestampMs === null || currentMs - lastTimestampMs >= TIMESTAMP_INTERVAL_MS)) {
      items.push({
        type: "timestamp",
        key: `friend-timestamp-${currentMs}-${index}`,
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
