"use client";

import Link from "next/link";
import Image from "next/image";
import { FormEvent, useEffect, useState } from "react";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import {
  ChatMessage,
  getChatHistory,
  getCyberMeSocialProfile,
  getMockDailyStory,
  mockCyberAvatar,
  saveChatHistory,
  sendChatMessage
} from "@/lib/cybermeSocial";
import { CyberAvatar, PersonaSnapshot } from "@/lib/cyberme";

export default function ChatPage() {
  const [persona, setPersona] = useState<PersonaSnapshot | null>(null);
  const [avatar, setAvatar] = useState<Pick<CyberAvatar, "display_name" | "archetype_name" | "avatar_image" | "status_line">>(mockCyberAvatar);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    const profile = getCyberMeSocialProfile();
    const userId = profile.persona?.user_id;
    setPersona(profile.persona);
    setAvatar(profile.avatar);
    setMessages(getChatHistory(userId));
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;

    const userMessage: ChatMessage = {
      id: `user_${Date.now()}`,
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString()
    };
    const reply = sendChatMessage(trimmed, persona, getMockDailyStory(persona));
    const nextMessages = [...messages, userMessage, reply];

    setMessages(nextMessages);
    saveChatHistory(persona?.user_id, nextMessages);
    setDraft("");
  }

  return (
    <main className="cyber-screen app-screen chat-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame chat-frame">
        <div className="main-tab-panel chat-panel">
          <div className="main-header">
            <p className="eyebrow">CYBERME CHAT</p>
            <h1 className="page-title">和 CyberMe 聊天</h1>
            <p className="page-subtitle">这里将成为你和赛博分身的对话空间。</p>
          </div>

          <section className="dashboard-card chat-profile-card">
            <div className="chat-avatar">
              {imageFailed ? (
                <span>头像待上传</span>
              ) : (
                <Image src={avatar.avatar_image} alt={avatar.archetype_name} width={88} height={88} onError={() => setImageFailed(true)} />
              )}
            </div>
            <div>
              <h2>{avatar.display_name}</h2>
              <p className="soft-note">{avatar.archetype_name}</p>
              <p className="status-line">{avatar.status_line}</p>
            </div>
          </section>

          <section className="dashboard-card chat-window" aria-label="聊天记录">
            {messages.map((message) => (
              <div className={message.role === "user" ? "chat-message user" : "chat-message cyberme"} key={message.id}>
                <span>{message.role === "user" ? "你" : "CyberMe"}</span>
                <p>{message.content}</p>
              </div>
            ))}
          </section>

          <form className="chat-input-bar" onSubmit={handleSubmit}>
            <input
              aria-label="输入聊天内容"
              placeholder="和 CyberMe 说点什么..."
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            <button className="primary-button" type="submit">发送</button>
          </form>

          <Link className="secondary-button full" href="/today">返回主界面</Link>
        </div>
      </section>
    </main>
  );
}
