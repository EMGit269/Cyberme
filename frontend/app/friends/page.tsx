"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import { MOCK_CYBERME_FRIENDS, type MockCyberFriend } from "@/data/mockCyberFriends";
import {
  addFriend,
  type AddedFriendWithDetails,
  exchangeStoryWithCyberMe,
  getAddedFriendsWithDetails,
  getFriendConversationPreview,
  getCyberMeSocialProfile,
  getMockFriendByCyberMeId,
  getNearbyCyberMes,
  getRecommendedStrangers,
  hasAddedFriend,
  removeFriend,
  type PublicCyberMeProfile,
  validateCyberMeId
} from "@/lib/cybermeSocial";

export default function FriendsPage() {
  const [searchId, setSearchId] = useState("");
  const [searchMessage, setSearchMessage] = useState("");
  const [searchResult, setSearchResult] = useState<MockCyberFriend | null>(null);
  const [friends, setFriends] = useState<AddedFriendWithDetails[]>([]);
  const [recommended, setRecommended] = useState<MockCyberFriend[]>([]);
  const [nearbyProfiles, setNearbyProfiles] = useState<PublicCyberMeProfile[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const { persona } = getCyberMeSocialProfile();
    setNearbyProfiles(getNearbyCyberMes(persona?.user_id, persona?.city_bias.base_city));
    refreshFriends();
  }, []);

  function refreshFriends() {
    setFriends(getAddedFriendsWithDetails());
    setRecommended(getRecommendedStrangers(3));
  }

  function markFailed(id: string) {
    setFailedImages((current) => ({ ...current, [id]: true }));
  }

  function handleSearchById() {
    const normalizedId = searchId.trim();
    setSearchResult(null);

    if (!validateCyberMeId(normalizedId)) {
      setSearchMessage("请输入 8 位数字 CyberMe ID。");
      return;
    }

    const friend = getMockFriendByCyberMeId(normalizedId);
    if (!friend) {
      setSearchMessage("没有找到这个 CyberMe，可能它还没有进入这座城市。");
      return;
    }

    if (hasAddedFriend(friend.id)) {
      setSearchMessage("你们已经是好友了。");
      setSearchResult(friend);
      return;
    }

    setSearchMessage("找到一个正在城市里生活的 CyberMe。");
    setSearchResult(friend);
  }

  function handleAddFriend(friendId: string) {
    addFriend(friendId, "search");
    setSearchMessage("已添加好友。");
    setSearchResult(null);
    refreshFriends();
  }

  function handleMockAction(profileId: string) {
    exchangeStoryWithCyberMe(profileId, "daily_mock_story");
    setModalOpen(true);
  }

  function handleRemoveFriend(friendId: string) {
    removeFriend(friendId);
    if (searchResult?.id === friendId) {
      setSearchResult(null);
    }
    refreshFriends();
  }

  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame friends-frame">
        <div className="main-tab-panel">
          <div className="main-header">
            <p className="eyebrow">CYBERME SOCIAL GRID</p>
            <h1 className="page-title">遇见其他 CyberMe</h1>
            <p className="page-subtitle">保留附近分身浏览，同时补上好友搜索、添加和单独聊天。</p>
          </div>

          <section className="dashboard-card friend-search-card">
            <div className="card-heading">
              <h2>搜索 CyberMe</h2>
              <span className="tag-pill">ID 添加</span>
            </div>
            <div className="friend-search-row">
              <input
                className="text-input"
                inputMode="numeric"
                maxLength={8}
                placeholder="输入 8 位 CyberMe ID"
                value={searchId}
                onChange={(event) => setSearchId(event.target.value.replace(/\D/g, "").slice(0, 8))}
              />
              <button className="primary-button full" type="button" onClick={handleSearchById}>
                搜索
              </button>
            </div>
            {searchMessage ? <p className="friend-search-message">{searchMessage}</p> : null}
            {searchResult ? (
              <FriendProfileCard
                friend={searchResult}
                failed={Boolean(failedImages[searchResult.id])}
                onImageError={() => markFailed(searchResult.id)}
                action={
                  hasAddedFriend(searchResult.id) ? (
                    <Link className="secondary-button full" href={`/friends/${searchResult.id}/chat`}>
                      进入聊天
                    </Link>
                  ) : (
                    <button className="primary-button full" type="button" onClick={() => handleAddFriend(searchResult.id)}>
                      添加好友
                    </button>
                  )
                }
              />
            ) : null}
          </section>

          <section className="dashboard-card">
            <div className="card-heading">
              <h2>我的好友</h2>
              <span className="tag-pill">{friends.length} 位</span>
            </div>
            {friends.length ? (
              <div className="friends-list">
                {friends.map((friend) => (
                  <FriendProfileCard
                    friend={friend}
                    failed={Boolean(failedImages[friend.id])}
                    onImageError={() => markFailed(friend.id)}
                    preview={getFriendConversationPreview(friend.id)}
                    action={
                      <>
                        <Link className="primary-button full" href={`/friends/${friend.id}/chat`}>
                          聊天
                        </Link>
                        <button className="secondary-button full" type="button" onClick={() => handleRemoveFriend(friend.id)}>
                          删除好友
                        </button>
                      </>
                    }
                    key={friend.id}
                  />
                ))}
              </div>
            ) : (
              <p className="soft-note">你还没有 CyberMe 好友。可以直接输入 ID 搜索，或者先从下方推荐里认识新朋友。</p>
            )}
          </section>

          <section className="dashboard-card">
            <div className="card-heading">
              <h2>推荐遇见</h2>
              <span className="tag-pill">可添加</span>
            </div>
            <div className="friends-list">
              {(recommended.length ? recommended : MOCK_CYBERME_FRIENDS.slice(0, 3)).map((friend) => (
                <FriendProfileCard
                  friend={friend}
                  failed={Boolean(failedImages[friend.id])}
                  onImageError={() => markFailed(friend.id)}
                  action={
                    <button
                      className="secondary-button full"
                      type="button"
                      onClick={() => {
                        setSearchId(friend.cybermeId);
                        setSearchMessage("已填入 ID，点击搜索后即可添加。");
                      }}
                    >
                      用 ID 添加
                    </button>
                  }
                  key={friend.id}
                />
              ))}
            </div>
          </section>

          <section className="dashboard-card">
            <div className="card-heading">
              <h2>附近分身</h2>
              <span className="tag-pill">浏览</span>
            </div>
            <div className="friends-list">
              {nearbyProfiles.map((profile) => (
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
                        onError={() => markFailed(profile.id)}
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
                        <span className="tag-pill" key={keyword}>
                          {keyword}
                        </span>
                      ))}
                    </div>
                    <div className="friend-actions">
                      <button className="secondary-button full" type="button" onClick={() => handleMockAction(profile.id)}>
                        查看分身
                      </button>
                      <button className="primary-button full" type="button" onClick={() => handleMockAction(profile.id)}>
                        交换故事
                      </button>
                    </div>
                  </div>
                </section>
              ))}
            </div>
          </section>

          <Link className="secondary-button full" href="/today">
            返回主界面
          </Link>
        </div>
      </section>

      {modalOpen ? (
        <div className="modal-backdrop">
          <section className="cyber-modal">
            <h2>附近分身仍是本地 mock</h2>
            <p>好友搜索、添加和单独聊天已经打通，本区“查看分身 / 交换故事”仍保留为后续真实社交接口的占位交互。</p>
            <button className="primary-button full" type="button" onClick={() => setModalOpen(false)}>
              知道了
            </button>
          </section>
        </div>
      ) : null}
    </main>
  );
}

function FriendProfileCard({
  friend,
  failed,
  onImageError,
  action,
  preview
}: {
  friend: MockCyberFriend;
  failed: boolean;
  onImageError: () => void;
  action: ReactNode;
  preview?: { lastMessage: string; lastMessageAt: string } | null;
}) {
  return (
    <section className="friend-card embedded-friend-card">
      <div className="friend-avatar">
        {failed ? (
          <span>头像待上传</span>
        ) : (
          <Image src={friend.avatarImage} alt={friend.archetype} width={84} height={84} onError={onImageError} />
        )}
      </div>
      <div className="friend-card-body">
        <div className="card-heading">
          <h2>{friend.displayName}</h2>
          <span className="tag-pill">{friend.city}</span>
        </div>
        <p className="friend-id-line">CyberMe ID: {friend.cybermeId}</p>
        <p className="soft-note">{friend.archetype} · {friend.mood}</p>
        <div className="tag-list">
          {friend.tags.map((tag) => (
            <span className="tag-pill" key={tag}>
              {tag}
            </span>
          ))}
        </div>
        <p className="soft-note">{friend.intro}</p>
        {preview ? (
          <div className="friend-conversation-preview">
            <strong>最近对话</strong>
            <p>{preview.lastMessage}</p>
            <span>{formatPreviewTime(preview.lastMessageAt)}</span>
          </div>
        ) : null}
        <div className="friend-actions">{action}</div>
      </div>
    </section>
  );
}

function formatPreviewTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "刚刚更新";

  return new Intl.DateTimeFormat("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(date);
}
