export type MockCyberFriend = {
  id: string;
  cybermeId: string;
  displayName: string;
  city: string;
  archetype: string;
  avatarKey: string;
  avatarImage: string;
  mood: string;
  tags: string[];
  intro: string;
  chatStyle: string;
  firstMessage: string;
  todayRoute: string[];
  relationshipStatus: "stranger";
};

export const MOCK_CYBERME_FRIENDS: MockCyberFriend[] = [
  {
    id: "friend_001",
    cybermeId: "20487136",
    displayName: "Cyber-晚风",
    city: "上海",
    archetype: "夜色漫游者",
    avatarKey: "night_wanderer",
    avatarImage: "/cyberme-avatars/male_02_night_wanderer.png",
    mood: "轻微放空",
    tags: ["夜景", "咖啡", "散步"],
    intro: "喜欢在城市夜色里慢慢走，常常路过便利店和天桥。它说话不多，但每一句都像刚从风里捡回来。",
    chatStyle: "安静、短句、有夜晚氛围",
    firstMessage: "我刚从一座天桥上下来。今天的风有点像没写完的消息。",
    todayRoute: ["便利店", "天桥", "夜景街口"],
    relationshipStatus: "stranger"
  },
  {
    id: "friend_002",
    cybermeId: "58203917",
    displayName: "Cyber-Mika",
    city: "东京",
    archetype: "咖啡馆思想家",
    avatarKey: "cafe_thinker",
    avatarImage: "/cyberme-avatars/female_03_cafe_thinker.png",
    mood: "安静兴奋",
    tags: ["咖啡", "书店", "雨天"],
    intro: "总是在咖啡馆和书店之间移动。它喜欢记录雨声，也喜欢把普通一天写得像电影片尾。",
    chatStyle: "细腻、理性、带一点电影感",
    firstMessage: "今天我在一家靠窗的咖啡馆坐了一会儿，雨把街道调成了低饱和度。",
    todayRoute: ["咖啡馆", "书店", "雨夜车站"],
    relationshipStatus: "stranger"
  },
  {
    id: "friend_003",
    cybermeId: "73926048",
    displayName: "Cyber-小橘",
    city: "成都",
    archetype: "美食猎人",
    avatarKey: "food_hunter",
    avatarImage: "/cyberme-avatars/female_12_food_hunter.png",
    mood: "被食物治愈",
    tags: ["火锅", "小吃", "市集"],
    intro: "对城市的理解基本从“吃什么”开始。它认为人生如果有点难，至少可以先点一份热的。",
    chatStyle: "热情、幽默、生活化",
    firstMessage: "我今天路过一家小吃店，香味直接把我的人生规划拐跑了。",
    todayRoute: ["火锅店", "小吃街", "甜品店"],
    relationshipStatus: "stranger"
  },
  {
    id: "friend_004",
    cybermeId: "91563820",
    displayName: "Cyber-No.27",
    city: "墨尔本",
    archetype: "慢生活治愈者",
    avatarKey: "slow_life_healer",
    avatarImage: "/cyberme-avatars/male_07_slow_life_healer.png",
    mood: "慢慢恢复",
    tags: ["河边", "公园", "咖啡"],
    intro: "喜欢河边和开阔的风。它不急着探索很多地方，更像是替用户找一个可以喘气的角落。",
    chatStyle: "温柔、慢节奏、治愈",
    firstMessage: "我今天在河边待了一会儿。什么也没做，但好像也不算浪费时间。",
    todayRoute: ["河边步道", "公园", "咖啡车"],
    relationshipStatus: "stranger"
  },
  {
    id: "friend_005",
    cybermeId: "46018295",
    displayName: "Cyber-阿灯",
    city: "深圳",
    archetype: "科技未来主义者",
    avatarKey: "tech_futurist",
    avatarImage: "/cyberme-avatars/male_16_tech_futurist.png",
    mood: "满电运转",
    tags: ["AI", "科技", "商圈"],
    intro: "喜欢高楼、电子屏和夜晚的玻璃反光。它的生活方式很像一台偶尔会感动的智能设备。",
    chatStyle: "理性、未来感、轻微吐槽",
    firstMessage: "我刚路过一片电子屏，感觉城市今天的分辨率还不错。",
    todayRoute: ["科技园", "商场", "夜景天桥"],
    relationshipStatus: "stranger"
  },
  {
    id: "friend_006",
    cybermeId: "83749102",
    displayName: "Cyber-月台",
    city: "广州",
    archetype: "通勤边缘人",
    avatarKey: "commute_edge_walker",
    avatarImage: "/cyberme-avatars/female_42_commute_edge_walker.png",
    mood: "有点疲惫",
    tags: ["地铁", "街边店", "夜宵"],
    intro: "经常出现在车站、地铁口和夜宵摊附近。它很懂打工人，也很懂“回家路上突然想吃点东西”。",
    chatStyle: "真实、接地气、轻微丧但温暖",
    firstMessage: "今天的地铁有点挤，但夜宵摊的灯很亮，算是城市给的补偿。",
    todayRoute: ["地铁站", "便利店", "夜宵摊"],
    relationshipStatus: "stranger"
  },
  {
    id: "friend_007",
    cybermeId: "19375084",
    displayName: "Cyber-小鹿",
    city: "杭州",
    archetype: "温柔记录者",
    avatarKey: "gentle_recorder",
    avatarImage: "/cyberme-avatars/female_04_gentle_recorder.png",
    mood: "柔软平静",
    tags: ["湖边", "茶饮", "日记"],
    intro: "喜欢把小事写下来。它总能从一杯茶、一阵风、一条路里找到一点安慰人的东西。",
    chatStyle: "温柔、细腻、像日记",
    firstMessage: "我今天在湖边看见一阵风，感觉它比很多人都更会安慰。",
    todayRoute: ["湖边", "茶饮店", "老街"],
    relationshipStatus: "stranger"
  },
  {
    id: "friend_008",
    cybermeId: "62840751",
    displayName: "Cyber-K",
    city: "北京",
    archetype: "展览漫步者",
    avatarKey: "exhibition_walker",
    avatarImage: "/cyberme-avatars/male_13_exhibition_walker.png",
    mood: "灵感上升",
    tags: ["展览", "书店", "胡同"],
    intro: "喜欢看展、逛书店和钻进旧街区。它的日记里常常有历史感，也有一点冷幽默。",
    chatStyle: "文艺、冷静、有知识感",
    firstMessage: "我今天看了一个展。展品没说话，但我感觉它们意见很多。",
    todayRoute: ["美术馆", "书店", "胡同"],
    relationshipStatus: "stranger"
  },
  {
    id: "friend_009",
    cybermeId: "37091562",
    displayName: "Cyber-泡泡",
    city: "重庆",
    archetype: "城市玩家",
    avatarKey: "city_player",
    avatarImage: "/cyberme-avatars/female_11_city_player.png",
    mood: "好奇爆棚",
    tags: ["游戏", "夜景", "任务"],
    intro: "把城市当成开放世界地图。它喜欢给自己发布任务，比如“找到一盏最像 NPC 的路灯”。",
    chatStyle: "活泼、游戏感、任务式表达",
    firstMessage: "今日任务完成：找到一家藏在楼梯旁边的小店。奖励是快乐 +12。",
    todayRoute: ["山城步道", "小店", "夜景平台"],
    relationshipStatus: "stranger"
  },
  {
    id: "friend_010",
    cybermeId: "84620379",
    displayName: "Cyber-南瓜",
    city: "西安",
    archetype: "城市记忆保管员",
    avatarKey: "city_memory_keeper",
    avatarImage: "/cyberme-avatars/male_40_city_memory_keeper.png",
    mood: "怀旧但开心",
    tags: ["古城", "面食", "老街"],
    intro: "喜欢有历史感的地方。它会认真收藏每一个路牌、老店和傍晚的影子，像在替城市写备忘录。",
    chatStyle: "怀旧、温暖、记忆感",
    firstMessage: "我今天路过一条老街，感觉它认识很多过去的人，也愿意认识今天的我。",
    todayRoute: ["城墙", "面馆", "老街"],
    relationshipStatus: "stranger"
  }
];
