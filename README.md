# Cyberme 中文使用指南

## 1. 项目简介

Cyberme 是一个带有虚拟人物、日志回顾、地图探索、好友社交和聊天能力的本地项目。

当前仓库由两部分组成：

- 根目录 `server.js`
  负责聊天接口、探索结果、日志/记忆检索、地图规划等后端逻辑。
- `frontend/`
  基于 Next.js 的前端界面，包含登录、今日探索、聊天、好友、历史记录等页面。

如果你只是想把项目跑起来，重点看下面的“快速启动”。

## 2. 目录说明

核心目录如下：

```text
Cyberme/
├─ data/                     本地数据、上下文、缓存结果
├─ frontend/                 Next.js 前端
├─ server.js                 Node 后端服务
├─ .env                      本地环境变量
├─ .env.example              环境变量示例
├─ start-3000.bat            后端 3000 端口启动脚本
├─ start-3001.bat            后端 3001 端口启动脚本
└─ run-3001.cmd              后端 3001 端口常驻窗口启动脚本
```

## 3. 环境要求

建议环境：

- Windows 10 / 11
- Node.js 18+
- `pnpm` 或 `npm`

当前项目里前端依赖安装在 `frontend/` 下，后端直接运行根目录 `server.js` 即可。

## 4. 环境变量配置

先复制环境变量模板：

```bash
copy .env.example .env
```

或手动新建 `.env`，至少补全下面这些变量：

```env
DEEPSEEK_API_KEY=你的 DeepSeek Key
DEEPSEEK_MODEL=deepseek-v4-flash
DEEPSEEK_BASE_URL=https://api.deepseek.com
AMAP_WEB_API_KEY=
AMAP_JS_API_KEY=
AMAP_JS_SECURITY_CODE=
```

说明：

- `DEEPSEEK_API_KEY`
  必填。聊天、探索、人物回复等大模型能力依赖它。
- `DEEPSEEK_MODEL`
  可选，默认 `deepseek-v4-flash`。
- `DEEPSEEK_BASE_URL`
  可选，默认 `https://api.deepseek.com`。
- `AMAP_WEB_API_KEY`
  可选。用于真实路径规划。
- `AMAP_JS_API_KEY`
  可选。用于前端地图渲染。
- `AMAP_JS_SECURITY_CODE`
  可选。高德 JS API 安全码。

如果不配置高德地图相关 key，部分地图与路线功能会回退到本地模拟结果。

## 5. 快速启动

### 5.1 启动后端

推荐方式一：双击运行

```bat
run-3001.cmd
```

这个方式会打开一个独立窗口，适合日常本地调试。窗口不要关。

也可以直接运行：

```bat
start-3001.bat
```

或手动启动：

```bash
node server.js
```

后端默认常用端口：

- `3001`

### 5.2 安装并启动前端

进入前端目录：

```bash
cd frontend
```

安装依赖：

```bash
corepack pnpm install
```

启动开发环境：

```bash
corepack pnpm dev -- --hostname 127.0.0.1 --port 3010
```

如果你习惯 `npm`，也可以：

```bash
npm install
npm run dev -- --hostname 127.0.0.1 --port 3010
```

### 5.3 打开页面

前端启动后，常用地址如下：

- 登录页
  [http://127.0.0.1:3010/login](http://127.0.0.1:3010/login)
- 今日探索页
  [http://127.0.0.1:3010/today](http://127.0.0.1:3010/today)
- 聊天页
  [http://127.0.0.1:3010/chat](http://127.0.0.1:3010/chat)
- 好友页
  [http://127.0.0.1:3010/friends](http://127.0.0.1:3010/friends)
- 历史页
  [http://127.0.0.1:3010/history](http://127.0.0.1:3010/history)

注意：

- `3010` 是前端页面端口。
- `3001` 是后端接口端口。
- 如果你打开 `3009` 或 `3000` 访问不到页面，先确认当前前端实际是不是跑在 `3010`。

## 6. 主要功能说明

### 6.1 虚拟人物聊天

- 支持和自己的虚拟人物聊天。
- 支持和好友人物聊天。
- 聊天时会结合日志历史和地点记忆做自然回复。
- 部分回复会附带“日志分享”或“地点分享”卡片。

### 6.2 单条消息删除

聊天页支持删除单条消息：

- 右键消息气泡删除
- 点击消息右上角“删除”按钮删除

这里删除的是某一条具体消息，不是整个会话。

### 6.3 今日探索

- 可从地图页发起今日探索
- 会生成探索结果、路线、节点、总结
- 结束后可进入地点卡片翻阅
- 首页会保留当天探索结果，除非手动点击“重置今日探索”

### 6.4 好友社交

- 可添加好友、删除好友
- 好友聊天会进入成熟版 `/chat` 界面
- 左侧好友卡片会显示最近一条消息预览

### 6.5 日志与记忆

- 可以查看历史探索日志
- 可以保存地点记忆
- 聊天时 AI 会在合适的时候自然引用这些内容

## 7. 数据与上下文文件

项目会从本地文件读取人物与用户上下文，用于增强回复质量。

### 7.1 地图浏览数据

路径：

```text
data/context/map_browse/<friendId>.json
```

用途：

- 为不同人物提供地图浏览偏好
- 如果找不到对应文件，会回退到：

```text
data/context/map_browse/default.json
```

### 7.2 人格特质

路径：

```text
data/context/persona_traits/<friendId>.md
```

用途：

- 控制不同虚拟人物的语气、偏好、行为风格
- 如果没有对应文件，会回退到：

```text
data/context/persona_traits/default.md
```

### 7.3 用户长期记忆

路径：

```text
data/context/user/long_term_memory.md
```

用途：

- 给 AI 提供用户长期背景信息

### 7.4 用户偏好

路径：

```text
data/context/user/preferences.json
```

用途：

- 给 AI 提供收藏地点、偏好风格等参考

## 8. 常用开发命令

### 后端

```bash
node server.js
```

### 前端开发

```bash
cd frontend
corepack pnpm dev -- --hostname 127.0.0.1 --port 3010
```

### 前端检查

```bash
cd frontend
corepack pnpm lint
```

### 后端语法检查

```bash
node --check server.js
```

## 9. 常见问题

### 9.1 页面提示 “127.0.0.1 拒绝连接”

常见原因：

- 前端没有启动
- 前端端口不是你打开的那个
- 你打开了后端端口而不是前端页面端口

排查方式：

1. 确认 `frontend` 是否已运行
2. 确认当前页面端口是不是 `3010`
3. 确认后端 `3001` 已启动

### 9.2 聊天没有回复

常见原因：

- `.env` 里没有填写 `DEEPSEEK_API_KEY`
- DeepSeek key 无效
- 后端没有启动

### 9.3 地图不显示或真实路径不可用

常见原因：

- 没有填写高德地图相关 key
- 高德 key 配置不完整

这时系统通常会退回本地模拟数据。

### 9.4 为什么日志、探索、会话会出现在 `data/store.json`

这是本地运行数据文件，用来保存：

- 会话消息
- 今日探索
- 日志/事件状态

一般不建议把这类运行态数据作为代码改动一起提交。

## 10. 提交与推送建议

建议只提交真正需要版本管理的内容，例如：

- `frontend/` 下的代码
- `server.js`
- 配置模板
- 文档

不建议随手提交这些内容：

- `data/store.json`
- 本地缓存
- 临时调试结果

## 11. 当前推荐启动组合

如果你想用和现在这套仓库最一致的方式启动，建议：

1. 根目录运行 `run-3001.cmd`
2. `cd frontend`
3. 运行：

```bash
corepack pnpm dev -- --hostname 127.0.0.1 --port 3010
```

4. 打开：

```text
http://127.0.0.1:3010/login
```

这是目前最稳定、最接近开发时实际使用的方式。
