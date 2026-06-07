"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { CyberBackdrop } from "@/components/CyberBackdrop";
import { MOCK_CYBERME_FRIENDS, MockCyberFriend } from "@/data/mockCyberFriends";
import { loadFromLocalStorage, STORAGE_KEYS, CyberAvatar } from "@/lib/cyberme";
import {
  AddedFriendWithDetails,
  addFriend,
  getAddedFriendsWithDetails,
  getMockFriendByCyberMeId,
  getRecommendedStrangers,
  hasAddedFriend,
  validateCyberMeId
} from "@/lib/cybermeSocial";

export default function FriendsPage() {
  const [searchId, setSearchId] = useState("");
  const [searchMessage, setSearchMessage] = useState("");
  const [searchResult, setSearchResult] = useState<MockCyberFriend | null>(null);
  const [friends, setFriends] = useState<AddedFriendWithDetails[]>([]);
  const [recommended, setRecommended] = useState<MockCyberFriend[]>([]);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    refreshFriends();
  }, []);

  function refreshFriends() {
    setFriends(getAddedFriendsWithDetails());
    setRecommended(getRecommendedStrangers(3));
  }

  function handleSearchById() {
    const normalizedId = searchId.trim();
    setSearchResult(null);
    if (!validateCyberMeId(normalizedId)) {
      setSearchMessage("请输入 8 位数字 CyberMe ID");
      return;
    }

    const currentAvatar = loadFromLocalStorage<CyberAvatar>(STORAGE_KEYS.cyberAvatar);
    if (currentAvatar?.cybermeId === normalizedId) {
      setSearchMessage("不能添加自己的 CyberMe");
      return;
    }

    const friend = getMockFriendByCyberMeId(normalizedId);
    if (!friend) {
      setSearchMessage("没有找到这个 CyberMe，可能它还没有进入这座城市");
      return;
    }

    if (hasAddedFriend(friend.id)) {
      setSearchMessage("你们已经是好友了");
      setSearchResult(friend);
      return;
    }

    setSearchMessage("找到一个正在城市里生活的 CyberMe");
    setSearchResult(friend);
  }

  function handleAddFriend(friendId: string) {
    addFriend(friendId, "search");
    setSearchMessage("已添加好友");
    setSearchResult(null);
    refreshFriends();
  }

  function markFailed(id: string) {
    setFailedImages((current) => ({ ...current, [id]: true }));
  }

  return (
    <main className="cyber-screen app-screen">
      <CyberBackdrop />
      <section className="phone-frame main-app-frame friends-frame">
        <div className="main-tab-panel">
          <div className="main-header">
            <p className="eyebrow">CYBERME SOCIAL GRID</p>
            <h1 className="page-title">遇见其他 CyberMe</h1>
            <p className="page-subtitle">通过 8 位 CyberMe ID 添加好友，或者等 CyberMe 在探索里随机认识新朋友。</p>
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
              <button className="primary-button full" type="button" onClick={handleSearchById}>搜索</button>
            </div>
            {searchMessage ? <p className="friend-search-message">{searchMessage}</p> : null}
            {searchResult ? (
              <FriendProfileCard
                friend={searchResult}
                failed={Boolean(failedImages[searchResult.id])}
                onImageError={() => markFailed(searchResult.id)}
                action={<button className="primary-button full" type="button" onClick={() => handleAddFriend(searchResult.id)}>添加好友</button>}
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
                    action={<Link className="primary-button full" href={`/friends/${friend.id}/chat`}>聊天</Link>}
                    key={friend.id}
                  />
                ))}
              </div>
            ) : (
              <p className="soft-note">你还没有 CyberMe 好友。可以输入 ID 搜索，或者等 CyberMe 在探索中随机认识新朋友。</p>
            )}
          </section>

          <section className="dashboard-card">
            <div className="card-heading">
              <h2>推荐遇见</h2>
              <span className="tag-pill">背景库</span>
            </div>
            <div className="friends-list">
              {(recommended.length ? recommended : MOCK_CYBERME_FRIENDS.slice(0, 3)).map((friend) => (
                <FriendProfileCard
                  friend={friend}
                  failed={Boolean(failedImages[friend.id])}
                  onImageError={() => markFailed(friend.id)}
                  action={<button className="secondary-button full" type="button" onClick={() => { setSearchId(friend.cybermeId); setSearchMessage("已填入 ID，点击搜索后即可添加"); }}>搜索 ID 添加</button>}
                  key={friend.id}
                />
              ))}
            </div>
          </section>

          <Link className="secondary-button full" href="/today">返回主界面</Link>
        </div>
      </section>
    </main>
  );
}

function FriendProfileCard({
  friend,
  failed,
  onImageError,
  action
}: {
  friend: MockCyberFriend;
  failed: boolean;
  onImageError: () => void;
  action: ReactNode;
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
        <p className="friend-id-line">CyberMe ID：{friend.cybermeId}</p>
        <p className="soft-note">{friend.archetype} · {friend.mood}</p>
        <div className="tag-list">
          {friend.tags.map((tag) => <span className="tag-pill" key={tag}>{tag}</span>)}
        </div>
        <p className="soft-note">{friend.intro}</p>
        <div className="friend-actions">{action}</div>
      </div>
    </section>
  );
}
