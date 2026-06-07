"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import {
  PublicCyberMeProfile,
  exchangeStoryWithCyberMe,
  getCyberMeSocialProfile,
  getNearbyCyberMes
} from "@/lib/cybermeSocial";

export default function FriendsPage() {
  const [profiles, setProfiles] = useState<PublicCyberMeProfile[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const { persona } = getCyberMeSocialProfile();
    setProfiles(getNearbyCyberMes(persona?.user_id, persona?.city_bias.base_city));
  }, []);

  function handleMockAction(profileId: string) {
    exchangeStoryWithCyberMe(profileId, "daily_mock_story");
    setModalOpen(true);
  }

  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame friends-frame">
        <div className="main-tab-panel">
          <div className="main-header">
            <p className="eyebrow">CYBERME SOCIAL GRID</p>
            <h1 className="page-title">遇见其他 CyberMe</h1>
            <p className="page-subtitle">这里将展示其他城市里的赛博分身。每一个分身，都带着一条不同的城市路线。</p>
          </div>

          <div className="friends-list">
            {profiles.map((profile) => (
              <section className="dashboard-card friend-card" key={profile.id}>
                <div className="friend-avatar">
                  {failedImages[profile.id] ? (
                    <span>头像待上传</span>
                  ) : (
                    <Image
                      src={profile.avatarImage}
                      alt={profile.archetypeName}
                      width={84}
                      height={84}
                      onError={() => setFailedImages((current) => ({ ...current, [profile.id]: true }))}
                    />
                  )}
                </div>
                <div className="friend-card-body">
                  <div className="card-heading">
                    <h2>{profile.displayName}</h2>
                    <span className="tag-pill">{profile.city}</span>
                  </div>
                  <p className="soft-note">{profile.statusLine}</p>
                  <div className="tag-list">
                    <span className="tag-pill">{profile.mood}</span>
                    {profile.keywords.map((keyword) => (
                      <span className="tag-pill" key={keyword}>{keyword}</span>
                    ))}
                  </div>
                  <div className="friend-actions">
                    <button className="secondary-button full" type="button" onClick={() => handleMockAction(profile.id)}>查看分身</button>
                    <button className="primary-button full" type="button" onClick={() => handleMockAction(profile.id)}>交换故事</button>
                  </div>
                </div>
              </section>
            ))}
          </div>

          <Link className="secondary-button full" href="/today">返回主界面</Link>
        </div>
      </section>

      {modalOpen ? (
        <div className="modal-backdrop">
          <section className="cyber-modal">
            <h2>功能等待开发，尽情期待</h2>
            <p>该功能将在后续版本开放，未来可接入真实用户系统与公开分身资料。</p>
            <button className="primary-button full" type="button" onClick={() => setModalOpen(false)}>知道了</button>
          </section>
        </div>
      ) : null}
    </main>
  );
}
