"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  type CyberAvatar,
  type PersonaSnapshot,
  STORAGE_KEYS,
  buildCyberAvatar,
  copyToClipboard,
  display,
  loadFromLocalStorage,
  saveToLocalStorage
} from "@/lib/cyberme";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import { syncCurrentProfileToActiveAccount } from "@/lib/auth";

export default function AvatarResultPage() {
  const [persona, setPersona] = useState<PersonaSnapshot | null>(null);
  const [avatar, setAvatar] = useState<CyberAvatar | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const storedPersona = loadFromLocalStorage<PersonaSnapshot>(STORAGE_KEYS.personaSnapshot);
    if (!storedPersona) return;
    const builtAvatar = buildCyberAvatar(storedPersona);
    saveToLocalStorage(STORAGE_KEYS.cyberAvatar, builtAvatar);
    syncCurrentProfileToActiveAccount();
    setPersona(storedPersona);
    setAvatar(builtAvatar);
  }, []);

  async function handleCopy() {
    if (!persona?.profilePrompt) return;
    await copyToClipboard(persona.profilePrompt);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  if (!persona || !avatar) {
    return (
      <main className="cyber-screen app-screen">
        <CyberBackdrop />
        <section className="phone-frame result-frame">
          <div className="empty-state">
            <div className="cyber-avatar-showcase small">
              <div className="halo" />
              <div className="avatar-missing-card">还没有生成 CyberMe 头像</div>
            </div>
            <h1 className="page-title">先完成问卷</h1>
            <p className="page-subtitle">需要先生成 persona 和 avatar，才能进入融合后的完整界面。</p>
            <Link className="primary-button full" href="/questionnaire">
              去定制问卷
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame result-frame">
        <div className="topbar center">
          <div>
            <p className="eyebrow">CYBER AVATAR READY</p>
            <h1 className="page-title">你的 CyberMe 已生成</h1>
          </div>
        </div>
        <p className="page-subtitle centered">
          现在可以把这个人格快照带入今天主页、真实对话页和地图规划页。
        </p>

        <div className="cyber-avatar-showcase result-avatar">
          <div className="halo" />
          <CyberAvatarImage avatar={avatar} />
          <div className="scanline" />
        </div>
        <div className="archetype-meta">
          <span>{String(avatar.archetype_id).padStart(2, "0")}</span>
          <strong>{avatar.archetype_name}</strong>
        </div>

        <section className="identity-card">
          <h2>{avatar.display_name}</h2>
          <p className="status-line">{avatar.status_line}</p>

          <div className="summary-block">
            <h3>核心人格</h3>
            <p>{avatar.persona_summary}</p>
          </div>
          <div className="stats-grid">
            <InfoItem label="社交能量" value={display("social_energy", persona.core_traits.social_energy)} />
            <InfoItem label="探索风格" value={display("exploration_style", persona.core_traits.exploration_style)} />
            <InfoItem label="默认城市" value={persona.city_bias.base_city || "未填写"} />
            <InfoItem label="说话语气" value={display("voice", persona.tone_style.voice)} />
            <InfoItem label="外观风格" value={display("visual_style", avatar.visual_style)} />
            <InfoItem label="生活节奏" value={display("life_pace", persona.core_traits.life_pace)} />
          </div>

          <TagGroup title="兴趣标签" tags={persona.preference_tags} />
          <TagGroup title="擅长事项" tags={persona.strengths} />
          <TagGroup title="偏好的城市空间" tags={persona.city_bias.preferred_places} />
        </section>

        <section className="prompt-panel">
          <button className="prompt-toggle" type="button" onClick={() => setExpanded((value) => !value)}>
            <span>用户画像提示词</span>
            <span>{expanded ? "收起" : "展开"}</span>
          </button>
          {expanded ? <pre>{persona.profilePrompt}</pre> : null}
          <button className="secondary-button full" type="button" onClick={handleCopy}>
            {copied ? "已复制" : "复制画像提示词"}
          </button>
        </section>

        <div className="result-actions">
          <Link className="primary-button full" href="/today">
            进入今日主界面
          </Link>
          <Link className="secondary-button full" href="/chat">
            进入真实对话
          </Link>
        </div>
      </section>
    </main>
  );
}

function CyberAvatarImage({ avatar }: { avatar: CyberAvatar }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="avatar-missing-card">
        <span>{String(avatar.archetype_id).padStart(2, "0")}</span>
        头像资源暂不可用
      </div>
    );
  }

  return (
    <Image
      className="cyber-avatar-image"
      src={avatar.avatar_image}
      alt={avatar.archetype_name}
      width={200}
      height={200}
      priority
      onError={() => setFailed(true)}
    />
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="info-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function TagGroup({ title, tags }: { title: string; tags: string[] }) {
  return (
    <div className="tag-section">
      <h3>{title}</h3>
      <div className="tag-list">
        {(tags.length ? tags : ["未填写"]).map((tag) => (
          <span className="tag-pill" key={tag}>
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
}
