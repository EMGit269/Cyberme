export type AchievementRarity = "prismatic" | "gold" | "silver" | "bronze";

export type Achievement = {
  id: number;
  key: string;
  name: string;
  rarity: AchievementRarity;
  rarityLabel: string;
  image: string;
  shortText: string;
  description: string;
  unlockHint: string;
  conditionTags: string[];
};

const rarityLabels: Record<AchievementRarity, string> = {
  prismatic: "棱彩",
  gold: "金色",
  silver: "银色",
  bronze: "铜色"
};

const unlockHints: Record<AchievementRarity, string> = {
  prismatic: "极稀有城市事件会触发这枚成就。",
  gold: "完成高浓度探索或关键城市事件后有机会获得。",
  silver: "在特定地点、时间或情绪路线中有机会获得。",
  bronze: "完成日常探索、记录或小发现后有机会获得。"
};

function makeAchievement(
  id: number,
  key: string,
  name: string,
  rarity: AchievementRarity,
  description: string,
  conditionTags: string[]
): Achievement {
  const firstSentence = description.split("。")[0] || description;

  return {
    id,
    key,
    name,
    rarity,
    rarityLabel: rarityLabels[rarity],
    image: `/achievements/achievement_${String(id).padStart(3, "0")}.png`,
    shortText: firstSentence,
    description,
    unlockHint: unlockHints[rarity],
    conditionTags
  };
}

export const ACHIEVEMENTS: Achievement[] = [
  makeAchievement(1, "city_recognized_you", "城市把你认出来了", "prismatic", "今日日志里，城市仿佛主动回应了 CyberMe。某条街、某盏灯、某阵风，都像提前知道你会经过。", ["city", "rare", "emotion"]),
  makeAchievement(2, "parallel_life_overlap", "平行人生重叠", "prismatic", "今日路线和用户理想中的一天高度相似。CyberMe 可能在另一条时间线上，替你试穿了一次人生。", ["ideal_day", "rare"]),
  makeAchievement(3, "neon_oracle", "霓虹神谕", "prismatic", "今日夜景、天气、地点和情绪罕见同步。CyberMe 声称它在一块发光招牌里看见了未来三秒，可信度未知，氛围满分。", ["night", "neon", "weather", "rare"]),
  makeAchievement(4, "city_core_fragment", "城市核心碎片", "prismatic", "今日同时出现美食、夜景、情绪转折、隐藏地点和记忆写入。CyberMe 从城市深处捡到一枚高浓度核心碎片，摸起来有点像心跳。", ["food", "night", "hidden", "memory", "rare"]),
  makeAchievement(5, "seventh_life", "第七种生活", "prismatic", "今日日志离谱到像一段陌生人生。CyberMe 短暂脱离普通日程，进入一座只在想象里营业的城市。", ["fantasy", "rare"]),
  makeAchievement(6, "neon_dream_collector", "霓虹梦境采集者", "gold", "今日多次出现夜景、灯牌、玻璃反光或高楼。CyberMe 从城市表面采集到一小罐会发光的梦。", ["night", "neon"]),
  makeAchievement(7, "complete_city_loop", "完整城市回路", "gold", "今日路线形成闭环，起点和终点产生呼应。CyberMe 在地图上画出一个小型能量法阵，路人毫无察觉。", ["route", "loop"]),
  makeAchievement(8, "lonely_aesthetics_master", "孤独美学大师", "gold", "今日偏独处，日志画面感很强。CyberMe 把一个人的时间修成了高级城市滤镜。", ["alone", "aesthetic"]),
  makeAchievement(9, "emotion_power_station", "情绪发电站", "gold", "今日日志情绪浓度很高。CyberMe 用你的心情给整条街供电三分钟，电费暂时无人认领。", ["emotion"]),
  makeAchievement(10, "midnight_main_quest", "深夜主线任务", "gold", "今日关键探索发生在夜晚，并触发重要日志。CyberMe 进入城市隐藏主线，路灯开始像 NPC 一样沉默。", ["night", "quest"]),
  makeAchievement(11, "unplanned_miracle", "非计划奇迹", "gold", "今日临时改路线后发现关键地点。CyberMe 误入隐藏剧情，并假装一切都在计划里。", ["spontaneous", "route"]),
  makeAchievement(12, "city_dungeon_clearer", "城市副本通关者", "gold", "今日完成五个或以上地点探索。CyberMe 像刷副本一样跑完一个城区，鞋底获得轻微史诗感。", ["route", "game"]),
  makeAchievement(13, "inspiration_critical_hit", "灵感暴击", "gold", "今日日志出现强烈创意、故事感或幻想内容。CyberMe 的想象力短暂击穿现实地图。", ["creative", "story"]),
  makeAchievement(14, "private_save_point", "私人存档点", "gold", "今日某个地点被写成长期记忆。CyberMe 在城市里插下一枚只属于你的记忆锚点。", ["memory"]),
  makeAchievement(15, "human_life_deluxe", "人类生活高仿版", "gold", "今日行程自然完整，有吃、有走、有停、有心情。CyberMe 的人类模拟等级提升，差一点就会抱怨星期一。", ["daily", "food", "route"]),
  makeAchievement(16, "dusk_emotion_sample", "黄昏情绪样本", "silver", "今日探索发生在傍晚，或日志出现黄昏描写。CyberMe 捕获了城市最会装电影的时间段。", ["dusk", "emotion"]),
  makeAchievement(17, "three_points_line", "三点成线", "silver", "今日路线包含至少三个地点。CyberMe 用脚步画出了一条小小的命运折线。", ["route"]),
  makeAchievement(18, "hidden_shop_witness", "隐藏店铺目击者", "silver", "今日发现独立小店、小众空间或非热门地点。这家店可能只对特定心情的人开放。", ["hidden", "shop"]),
  makeAchievement(19, "night_walk_permit", "夜行许可", "silver", "今日探索包含夜晚内容。CyberMe 获得临时夜行权限，可以合法观察霓虹、玻璃和一点点孤独。", ["night"]),
  makeAchievement(20, "emotion_transition_master", "情绪转场大师", "silver", "日志中出现明显情绪变化。CyberMe 成功从“还好”走到了“好像有点感受”。", ["emotion"]),
  makeAchievement(21, "culture_oxygen_tank", "文化氧气瓶", "silver", "今日路线包含书店、展览、博物馆或艺术区。CyberMe 的精神电量上涨了 38%，虽然腿可能累了。", ["culture", "bookstore", "museum"]),
  makeAchievement(22, "city_appetite_awakened", "城市胃口觉醒", "silver", "今日多次出现食物或饮品。CyberMe 发现味觉也可以当导航系统，而且经常比地图靠谱。", ["food", "drink"]),
  makeAchievement(23, "route_like_life", "路线像人生", "silver", "今日路线有起点、转折和终点。CyberMe 走着走着，突然理解了“计划赶不上心情”。", ["route", "emotion"]),
  makeAchievement(24, "crowd_edge_observer", "人群边缘观察", "silver", "今日经过热闹区域，但记录角度偏旁观。CyberMe 站在人群边上，完成了一次低耗能社交。", ["crowd", "social"]),
  makeAchievement(25, "light_rain_verified", "小雨认证", "silver", "日志出现雨、湿地面、伞或阴天。CyberMe 今天被天气轻轻拍了一下肩膀。", ["rain", "weather"]),
  makeAchievement(26, "reverse_check_in", "反向打卡者", "silver", "今日没有选择热门地点，反而去了冷门区域。CyberMe 拒绝攻略绑架，开始相信自己的脚。", ["hidden", "route"]),
  makeAchievement(27, "mood_map_maker", "心情地图绘制员", "silver", "日志把地点和情绪连接起来。CyberMe 画出了一张只有你能看懂的城市心情图。", ["emotion", "map"]),
  makeAchievement(28, "window_shopping_survivor", "不买也逛完", "silver", "今日路线包含商圈或购物空间，但没有明显消费。CyberMe 完成高难度技能：精神购物。", ["shopping"]),
  makeAchievement(29, "city_gap_researcher", "城市缝隙研究员", "silver", "今日出现桥下、转角、楼间、小路等空间。CyberMe 发现城市最柔软的秘密，经常藏在缝里。", ["hidden", "alley"]),
  makeAchievement(30, "echo_from_yesterday", "昨天的回声", "silver", "今日日志延续了之前的记忆。CyberMe 开始拥有连续生活感，像一个认真写日记的小幽灵。", ["memory", "journal"]),
  makeAchievement(31, "online_today", "今日上线成功", "bronze", "CyberMe 完成了一次当天探索。城市系统检测到：你今天也努力活着，值得发一枚小奖章。", ["daily"]),
  makeAchievement(32, "caffeine_supply_point", "咖啡因补给点", "bronze", "今日路线经过咖啡店、奶茶店或饮品店。CyberMe 已确认，很多人的人生动力来自一杯带冰的东西。", ["cafe", "drink"]),
  makeAchievement(33, "passing_life", "路过型人生", "bronze", "CyberMe 路过了一个地点。虽然没有停下，但城市已经偷偷把你的影子记在路边。", ["route"]),
  makeAchievement(34, "alley_unboxing", "小巷开箱", "bronze", "今日探索出现小巷、转角或隐藏店铺。CyberMe 打开了一个城市盲盒，里面装着一点灰尘和一点惊喜。", ["alley", "hidden"]),
  makeAchievement(35, "weather_recorder", "天气记录员", "bronze", "日志记录了天气。云、风、雨、太阳都被放进了今天的城市档案里，像一些不会说话的朋友。", ["weather"]),
  makeAchievement(36, "tiny_deviation", "轻微偏航", "bronze", "今日路线出现绕路或临时改变。CyberMe 走偏了一点，但偏得很有审美。", ["route", "spontaneous"]),
  makeAchievement(37, "one_sentence_archive", "一句话存档", "bronze", "今日日志很短，但完整保存。CyberMe 用最少的字，把今天轻轻按进了记忆里。", ["journal"]),
  makeAchievement(38, "streetlight_scavenger", "街灯拾荒者", "bronze", "日志中出现街灯、灯光或夜色。CyberMe 在路边捡到一小块发亮的城市碎片。", ["light", "night"]),
  makeAchievement(39, "low_battery_open", "低电量营业中", "bronze", "今日探索时间较短，但仍然完成。CyberMe 用一点点电量，撑起了一整天的体面。", ["short", "daily"]),
  makeAchievement(40, "wind_archive", "风吹过存档", "bronze", "日志中出现风、空气或温度变化。CyberMe 第一次认真记住了风的形状。", ["wind", "weather"]),
  makeAchievement(41, "meal_survivor", "饭点生存家", "bronze", "今日路线包含餐厅、小吃或便利店。城市探索的终极问题出现了：今天到底吃什么。", ["food"]),
  makeAchievement(42, "commute_edge_person", "通勤边缘人", "bronze", "今日探索靠近车站、公交站或地铁。CyberMe 混入了城市血管，短暂成为一颗移动的细胞。", ["commute"]),
  makeAchievement(43, "window_gazer", "橱窗凝视者", "bronze", "今日经过商店、橱窗或商场。CyberMe 完成了一次“只看看也很开心”的高级修炼。", ["shopping"]),
  makeAchievement(44, "mental_screenshot", "精神截图", "bronze", "日志中出现适合拍照的画面。CyberMe 已在脑内相册保存一张不存在的照片。", ["photo", "aesthetic"]),
  makeAchievement(45, "quiet_landing", "安静落地", "bronze", "今日路线偏安静、慢节奏。CyberMe 在城市噪音里找到了一块柔软的降落点。", ["quiet", "slow"]),
  makeAchievement(46, "nearby_adventurer", "附近冒险家", "bronze", "探索地点离生活圈很近。CyberMe 证明，家附近也藏着一些小型剧情。", ["nearby"]),
  makeAchievement(47, "normal_human_simulation", "正常人类模拟", "bronze", "今日行动很日常。CyberMe 学会了像普通人一样走路、发呆、思考晚饭。", ["daily"]),
  makeAchievement(48, "meaning_found_by_chance", "随手捡到意义", "bronze", "今日出现一个意外地点或小发现。CyberMe 在没准备好的地方，捡到了一点刚刚好的心情。", ["surprise"]),
  makeAchievement(49, "ordinary_day_verified", "平凡日常认证", "bronze", "今日没有大事件发生，日志依然完整。生活有时候很普通，但普通也需要有人认真保存。", ["daily", "journal"]),
  makeAchievement(50, "city_check_in_success", "城市签到成功", "bronze", "完成当天探索记录。城市已收到你的到访申请，并盖了一个看不见的章。", ["daily", "check_in"])
];
