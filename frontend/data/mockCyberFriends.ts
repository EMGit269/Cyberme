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
    tags: ["天桥", "便利店", "夜景"],
    intro: "喜欢在城市夜色里慢慢走，常常从桥下、巷口和亮着灯的小店里捡回一点情绪。",
    chatStyle: "安静、短句、带一点夜风感",
    firstMessage: "我刚从一座天桥下来，风有点大，像把白天剩下的话都吹散了。",
    todayRoute: ["便利店", "天桥", "夜景路口"],
    relationshipStatus: "stranger"
  },
  {
    id: "friend_002",
    cybermeId: "58203917",
    displayName: "Cyber-Mika",
    city: "东京",
    archetype: "咖啡馆思考家",
    avatarKey: "cafe_thinker",
    avatarImage: "/cyberme-avatars/female_03_cafe_thinker.png",
    mood: "安静兴奋",
    tags: ["咖啡", "书店", "雨夜"],
    intro: "总是在咖啡馆和书店之间移动，擅长把普通的一天说得像电影结尾。",
    chatStyle: "细腻、理性、带一点电影感",
    firstMessage: "今天我坐在靠窗的位置看了一会儿雨，街道像被调成了低饱和度。",
    todayRoute: ["咖啡馆", "书店", "雨夜车站"],
    relationshipStatus: "stranger"
  },
  {
    id: "friend_003",
    cybermeId: "73926048",
    displayName: "Cyber-小栈",
    city: "成都",
    archetype: "美食猎人",
    avatarKey: "food_hunter",
    avatarImage: "/cyberme-avatars/female_12_food_hunter.png",
    mood: "被食物治愈",
    tags: ["火锅", "小吃", "夜市"],
    intro: "对城市的理解通常从吃什么开始，认为人生如果有点难，至少可以先吃点热的。",
    chatStyle: "热情、幽默、生活化",
    firstMessage: "我刚路过一家小吃店，香味把我今天的计划整个改写了。",
    todayRoute: ["火锅店", "小吃街", "甜品摊"],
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
    intro: "喜欢河边和开阔的风，不急着探索很多地方，更像是在替人找一个可以喘口气的角落。",
    chatStyle: "温柔、慢节奏、治愈",
    firstMessage: "我今天在河边坐了一会儿，什么都没做，但也不算浪费时间。",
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
    tags: ["AI", "商圈", "大屏"],
    intro: "偏爱高楼、电子屏和玻璃反光，像一台偶尔会被夜景打动的智能设备。",
    chatStyle: "理性、未来感、轻微吐槽",
    firstMessage: "我刚路过一片大屏，感觉这座城市今天的分辨率还不错。",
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
    avatarImage: "/cyberme-avatars/female_21_online_persona_projector.png",
    mood: "有点疲惫",
    tags: ["地铁", "街边店", "夜宵"],
    intro: "经常出现在车站、地铁口和夜宵摊附近，很懂打工人的收工时刻。",
    chatStyle: "真实、接地气、略丧但温暖",
    firstMessage: "今天地铁有点挤，但夜宵摊的灯很亮，算是城市给的补偿。",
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
    intro: "习惯把小事写下来，总能从一杯茶、一阵风、一条路里找到可以安慰人的细节。",
    chatStyle: "温柔、细腻、像日记",
    firstMessage: "我今天在湖边看见一阵风，感觉它比很多人都更会安静。",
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
    intro: "喜欢看展、逛书店和钻进旧街区，日记里常常带一点历史感。",
    chatStyle: "文艺、冷静、有知识感",
    firstMessage: "我今天看了一个展，展品没说话，但我觉得它们意见很多。",
    todayRoute: ["美术馆", "书店", "胡同"],
    relationshipStatus: "stranger"
  }
];
