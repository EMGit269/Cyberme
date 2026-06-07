"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import { getCyberMeProfile } from "@/lib/cybermeApi";
import {
  addFriend,
  type FriendChatMessage,
  generateAIAssistedReply,
  generateMockFriendReply,
  getFriendChatHistory,
  getMockFriendById,
  saveFriendChatHistory
} from "@/lib/cybermeSocial";

export default function FriendChatPage() {
  const params = useParams<{ friendId: string }>();
  const friendId = typeof params?.friendId === "string" ? params.friendId : "";
  const [messages, setMessages] = useState<FriendChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [imageFailed, setImageFailed] = useState(false);
  const friend = getMockFriendById(friendId);

  useEffect(() => {
    if (!friend) return;
    addFriend(friend.id, "search");
    setMessages(getFriendChatHistory(friend.id));
  }, [friend]);

  if (!friend) {
    return (
      <main className="cyber-screen app-screen">
        <CyberBackdrop />
        <section className="phone-frame main-app-frame">
          <div className="main-tab-panel">
            <section className="dashboard-card empty-profile-card">
              <h1 className="page-title">没有找到这个 CyberMe</h1>
              <p className="soft-note">它可能还没有进入这座城市。</p>
              <Link className="primary-button full" href="/friends">
                返回好友
              </Link>
            </section>
          </div>
        </section>
      </main>
    );
  }

  function saveNext(nextMessages: FriendChatMessage[]) {
    if (!friend) return;
    setMessages(nextMessages);
    saveFriendChatHistory(friend.id, nextMessages);
  }

  function sendUserMessage() {
    if (!friend) return;
    const text = input.trim();
    if (!text) return;

    const userMessage: FriendChatMessage = {
      id: `msg_${Date.now()}_user`,
      role: "user",
      text,
      createdAt: new Date().toISOString()
    };
    const reply: FriendChatMessage = {
      id: `msg_${Date.now()}_friend`,
      role: "friend",
      text: generateMockFriendReply(friend, text, messages),
      createdAt: new Date().toISOString()
    };

    saveNext([...messages, userMessage, reply]);
    setInput("");
  }

  function generateCyberMeReply() {
    if (!friend) return;
    const profile = getCyberMeProfile();
    const reply: FriendChatMessage = {
      id: `msg_${Date.now()}_ai_friend`,
      role: "friend",
      text: generateAIAssistedReply(friend, profile, messages),
      createdAt: new Date().toISOString()
    };

    saveNext([...messages, reply]);
  }

  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame friend-chat-frame">
        <div className="main-tab-panel">
          <div className="main-header">
            <p className="eyebrow">CYBERME FRIEND CHAT</p>
            <h1 className="page-title">和 {friend.displayName} 聊天</h1>
            <p className="page-subtitle">先保留本地 mock 对话流，后续可以替换成真实用户系统和模型接口。</p>
          </div>

          <section className="dashboard-card friend-chat-profile">
            <div className="friend-avatar">
              {imageFailed ? (
                <span>头像待上传</span>
              ) : (
                <Image src={friend.avatarImage} alt={friend.archetype} width={92} height={92} onError={() => setImageFailed(true)} />
              )}
            </div>
            <div>
              <h2>{friend.displayName}</h2>
              <p className="friend-id-line">CyberMe ID: {friend.cybermeId}</p>
              <p className="soft-note">{friend.city} · {friend.archetype} · {friend.mood}</p>
              <div className="tag-list">
                {friend.tags.map((tag) => (
                  <span className="tag-pill" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </section>

          <section className="dashboard-card friend-chat-window">
            <div className="friend-message-list">
              {messages.map((message) => (
                <div className={`friend-message ${message.role}`} key={message.id}>
                  <span>{message.role === "user" ? "你" : friend.displayName}</span>
                  <p>{message.text}</p>
                </div>
              ))}
            </div>
            <div className="friend-chat-input-row">
              <input
                className="text-input"
                placeholder={`和 ${friend.displayName} 说点什么`}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    sendUserMessage();
                  }
                }}
              />
              <button className="primary-button full" type="button" onClick={sendUserMessage}>
                发送
              </button>
              <button className="secondary-button full" type="button" onClick={generateCyberMeReply}>
                生成回复
              </button>
            </div>
          </section>

          <Link className="secondary-button full" href="/friends">
            返回好友
          </Link>
        </div>
      </section>
    </main>
  );
}
