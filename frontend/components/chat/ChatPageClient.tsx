"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent, type MouseEvent } from "react";
import { createConversation, deleteMessage, getBootstrap, getConversation, sendMessage } from "@/lib/api";
import { getAddedFriendsWithDetails, getMockFriendById, type AddedFriendWithDetails } from "@/lib/cybermeSocial";
import { getMemoryArchive } from "@/lib/dailyJournal";
import { getCyberMeProfile, getJournalHistory } from "@/lib/cybermeApi";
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

type ChatSeed = {
  friendId: string;
  label: string;
  name: string;
  avatar: string;
  avatarName?: string;
  statusText: string;
  persona: PersonaSnapshot | null;
  avatarProfile: CyberAvatar | null;
};

const initialState: ChatState = {
  conversations: [],
  activeConversation: null,
  quickPrompts: []
};

const TIMESTAMP_INTERVAL_MS = 15 * 60 * 1000;
const EMPTY_MESSAGES: Message[] = [];

export function ChatPageClient() {
  const searchParams = useSearchParams();
  const [state, setState] = useState<ChatState>(initialState);
  const [composerValue, setComposerValue] = useState("");
  const [error, setError] = useState("");
  const [, startTransition] = useTransition();
  const [persona, setPersona] = useState<PersonaSnapshot | null>(null);
  const [avatarProfile, setAvatarProfile] = useState<CyberAvatar | null>(null);
  const [friendCards, setFriendCards] = useState<AddedFriendWithDetails[]>([]);
  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(null);
  const [isReplyPending, setIsReplyPending] = useState(false);
  const messageScrollRef = useRef<HTMLDivElement | null>(null);

  const selfSeed = useMemo(() => buildChatSeed(null), []);
  const activeConversationId = state.activeConversation?.id || "";
  const selectedFriend = friendCards.find((friend) => friend.id === selectedFriendId) || null;
  const activeMessages = state.activeConversation?.messages ?? EMPTY_MESSAGES;
  const timelineItems = useMemo(() => buildChatTimeline(activeMessages), [activeMessages]);

  useEffect(() => {
    const baseSelfSeed = buildChatSeed(null);
    setPersona(baseSelfSeed?.persona || null);
    setAvatarProfile(baseSelfSeed?.avatarProfile || null);
    setFriendCards(getAddedFriendsWithDetails());

    const requestedSeed = buildChatSeed(searchParams.get("friend"));
    startTransition(() => {
      void bootstrapChat(requestedSeed, baseSelfSeed);
    });
    // bootstrapChat intentionally follows route seed changes only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, startTransition]);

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
  }, [activeMessages, isReplyPending, selectedFriendId]);

  async function bootstrapChat(requestedSeed: ChatSeed | null, fallbackSelfSeed: ChatSeed | null) {
    try {
      const payload = await getBootstrap();
      const quickPrompts = payload.quickPrompts || [];
      const allConversations = payload.conversations || [];
      const storedActiveId = getActiveConversationId();

      let nextConversation: ConversationDetail | null = null;

      if (requestedSeed) {
        nextConversation = await ensureConversationForSeed(requestedSeed, allConversations, storedActiveId);
      } else if (storedActiveId) {
        try {
          const activePayload = await getConversation(storedActiveId);
          nextConversation = activePayload.conversation;
        } catch {
          clearActiveConversationId();
        }
      }

      if (!nextConversation && payload.conversation) {
        nextConversation = payload.conversation;
      }

      if (!nextConversation && fallbackSelfSeed) {
        nextConversation = await ensureConversationForSeed(fallbackSelfSeed, allConversations, null);
      }

      if (nextConversation?.id) {
        setActiveConversationId(nextConversation.id);
      }

      setSelectedFriendId(resolveSelectedFriendId(nextConversation?.friendId || ""));
      setState({
        conversations: nextConversation ? upsertSummary(allConversations, toSummary(nextConversation)) : allConversations,
        activeConversation: nextConversation,
        quickPrompts
      });
    } catch (loadError) {
      setError(toErrorMessage(loadError));
    }
  }

  async function ensureConversationForSeed(
    seed: ChatSeed,
    conversationPool: ConversationSummary[],
    preferredConversationId: string | null
  ) {
    if (preferredConversationId) {
      try {
        const preferredPayload = await getConversation(preferredConversationId);
        if (preferredPayload.conversation.friendId === seed.friendId) {
          return preferredPayload.conversation;
        }
      } catch {
        clearActiveConversationId();
      }
    }

    const matchedSummary = conversationPool.find((item) => item.friendId === seed.friendId) || null;
    if (matchedSummary) {
      const matchedPayload = await getConversation(matchedSummary.id);
      return matchedPayload.conversation;
    }

    const created = await createConversation({
      friendId: seed.friendId,
      label: seed.label,
      name: seed.name,
      avatar: seed.avatar,
      statusText: seed.statusText
    });

    return created.conversation;
  }

  async function refreshConversation(conversationId: string) {
    setError("");
    try {
      const payload = await getConversation(conversationId);
      setSelectedFriendId(resolveSelectedFriendId(payload.conversation.friendId));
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

  async function openSeedConversation(seed: ChatSeed) {
    setError("");
    const conversation = await ensureConversationForSeed(seed, state.conversations, getActiveConversationId());
    setSelectedFriendId(resolveSelectedFriendId(conversation.friendId));
    setState((current) => ({
      ...current,
      conversations: upsertSummary(current.conversations, toSummary(conversation)),
      activeConversation: conversation
    }));
    setActiveConversationId(conversation.id);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!composerValue.trim() || !activeConversationId || isReplyPending) return;

    const text = composerValue.trim();
    setComposerValue("");
    setError("");
    setIsReplyPending(true);

    setState((current) => {
      if (!current.activeConversation) return current;
      return {
        ...current,
        activeConversation: {
          ...current.activeConversation,
          messages: [
            ...current.activeConversation.messages,
            { id: `temp_${Date.now()}`, role: "user", text, createdAt: new Date().toISOString() }
          ]
        }
      };
    });

    try {
      const payload = await sendMessage(activeConversationId, text, buildChatKnowledgeContext());
      setState((current) => ({
        ...current,
        conversations: upsertSummary(current.conversations, payload.summary),
        activeConversation: payload.conversation
      }));
      setSelectedFriendId(resolveSelectedFriendId(payload.conversation.friendId));
    } catch (sendError) {
      setComposerValue(text);
      setError(toErrorMessage(sendError));
      await refreshConversation(activeConversationId);
    } finally {
      setIsReplyPending(false);
    }
  }

  function handleSelectFriend(friendId: string) {
    const seed = buildChatSeed(friendId);
    if (!seed) return;
    setSelectedFriendId(friendId);
    setIsReplyPending(false);
    void openSeedConversation(seed);
  }

  function handleSelectCyberMe() {
    setSelectedFriendId(null);
    setIsReplyPending(false);

    if (state.activeConversation && !getMockFriendById(state.activeConversation.friendId)) {
      return;
    }

    if (selfSeed) {
      void openSeedConversation(selfSeed);
      return;
    }

    const summary = state.conversations.find((item) => !getMockFriendById(item.friendId));
    if (summary) {
      void refreshConversation(summary.id);
    }
  }

  async function handleDeleteMessage(messageId: string, event: MouseEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!activeConversationId) return;
    if (!window.confirm("删除这条消息？")) return;

    setError("");

    try {
      const payload = await deleteMessage(activeConversationId, messageId);
      setSelectedFriendId(resolveSelectedFriendId(payload.conversation.friendId));
      setState((current) => ({
        ...current,
        conversations: upsertSummary(current.conversations, payload.summary),
        activeConversation: payload.conversation
      }));
    } catch (deleteError) {
      setError(toErrorMessage(deleteError));
    }
  }

  const sidebarConversationCount = friendCards.length + 1;
  const currentTitle = selectedFriend?.displayName || state.activeConversation?.label || avatarProfile?.display_name || "CyberMe";
  const currentSubtitle = selectedFriend
    ? `${selectedFriend.city} · ${selectedFriend.archetype} · ${selectedFriend.mood}`
    : state.activeConversation?.statusText || "继续聊天，把今天的心情和探索慢慢展开。";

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
                <h2>{currentTitle}</h2>
                <p>{currentSubtitle}</p>
              </div>
            </header>

            <section className="console-sidebar-head">
              <div className="card-heading">
                <h2>好友对话</h2>
                <span className="tag-pill">{sidebarConversationCount} 个</span>
              </div>
              <div className="console-list">
                <button
                  className={selectedFriendId === null ? "console-item is-active" : "console-item"}
                  type="button"
                  onClick={handleSelectCyberMe}
                >
                  <span className="console-avatar">M</span>
                  <div className="console-item-copy">
                    <strong>{avatarProfile?.display_name || "CyberMe"}</strong>
                    <span>虚拟人物对话</span>
                  </div>
                </button>
                {friendCards.map((friend) => {
                  const summary = state.conversations.find((item) => item.friendId === friend.id) || null;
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
                        <span>{summary?.lastMessage || friend.archetype}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </aside>

          <section className="console-main">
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
                        onContextMenu={(event) => void handleDeleteMessage(item.message.id, event)}
                        title="右键删除这条消息"
                      >
                        <div className="message-meta">
                          <span>{item.message.role === "user" ? "我" : currentTitle}</span>
                          <button
                            className="message-delete-button"
                            type="button"
                            onClick={(event) => void handleDeleteMessage(item.message.id, event)}
                            title="删除这条消息"
                          >
                            删除
                          </button>
                        </div>
                        <p>{item.message.text}</p>
                        {item.message.cards?.length ? (
                          <div className="message-share-grid">
                            {item.message.cards.map((card, index) =>
                              card.href ? (
                                <Link className="message-share-card" href={card.href} key={`${card.kind}-${index}`}>
                                  <strong>{card.title}</strong>
                                  {card.subtitle ? <span>{card.subtitle}</span> : null}
                                  <p>{card.summary}</p>
                                  {card.chips?.length ? (
                                    <div className="message-share-tags">
                                      {card.chips.map((chip) => (
                                        <em key={chip}>{chip}</em>
                                      ))}
                                    </div>
                                  ) : null}
                                </Link>
                              ) : (
                                <section className="message-share-card" key={`${card.kind}-${index}`}>
                                  <strong>{card.title}</strong>
                                  {card.subtitle ? <span>{card.subtitle}</span> : null}
                                  <p>{card.summary}</p>
                                  {card.chips?.length ? (
                                    <div className="message-share-tags">
                                      {card.chips.map((chip) => (
                                        <em key={chip}>{chip}</em>
                                      ))}
                                    </div>
                                  ) : null}
                                </section>
                              )
                            )}
                          </div>
                        ) : null}
                      </article>
                    )
                  )
                ) : (
                  <div className="console-empty large">还没有消息，发出第一句，开始这段对话。</div>
                )}

                {isReplyPending ? (
                  <article className="message-card is-pending">
                    <div className="message-meta">
                      <span>{currentTitle}</span>
                    </div>
                    <p className="typing-indicator">对方输入中...</p>
                  </article>
                ) : null}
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
                <button className="console-action strong" disabled={isReplyPending || !activeConversationId || !composerValue.trim()} type="submit">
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

function buildChatSeed(friendId: string | null): ChatSeed | null {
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

  const seed = buildConversationSeed();
  if (!seed) return null;

  return {
    friendId: seed.friendId,
    label: seed.label,
    name: seed.name,
    avatar: seed.avatar,
    avatarName: seed.avatarName,
    statusText: seed.statusText,
    persona: seed.persona,
    avatarProfile: seed.avatarProfile
  };
}

function buildChatKnowledgeContext() {
  const { persona } = getCyberMeProfile();
  return {
    journalHistory: getJournalHistory(persona?.user_id).map((entry) => ({
      journal_id: entry.journal_id,
      date: entry.date,
      mood: entry.mood,
      route_summary: entry.route_summary,
      content: entry.content,
      city: entry.city,
      virtual_name: entry.virtual_name,
      route_points: entry.route_points.map((point) => ({
        name: point.name,
        type: point.type
      }))
    })),
    memoryArchive: getMemoryArchive().map((item) => ({
      placeId: item.placeId,
      name: item.name,
      type: item.type,
      city: item.city,
      date: item.date,
      moodTag: item.moodTag,
      diaryText: item.diaryText,
      image: item.image
    }))
  };
}

function resolveSelectedFriendId(friendId: string) {
  return getMockFriendById(friendId)?.id || null;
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
      key: message.id || `${message.createdAt}-${index}`,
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
