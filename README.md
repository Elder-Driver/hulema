# 胡了吗

一个简洁、直观的纯前端麻将算牌工具：点选当前手牌即可实时算出**听哪些牌、各剩几张、胡多少倍/番**，摸牌后自动给出**打哪张最好**，并内置各玩法的常见**牌型图鉴**。

## 主要功能

- **五种主流玩法**
  - **四川血战**（默认）：108 张万条筒，支持自动判缺与手动定缺、根数计算、断幺九 / 对对胡 / 清一色 / 七对 / 龙七对 / 金钩钓 / 十八罗汉等常见牌型倍数。
  - **红中赖子**：红中作万能赖子，支持无红中翻倍、四红中、七对开关等配置。
  - **广东麻将**：支持推倒胡与鸡平胡切换，以及白板/红中做鬼牌。
  - **国标麻将**：136 张标准规则与常见番种计算（含 8 番起胡提示）。
  - **日本立直**：支持立直牌型与番数参考。
- **任意张数即时听牌计算**：支持吃、碰、明杠、暗杠录入，无论手牌是 13 张还是碰杠后的 10 / 7 / 4 / 1 张，都能准确计算听牌与胡牌倍数。
- **出牌建议**：摸牌后（如 14 / 11 / 8 / 5 / 2 张）自动按离听牌步数和进张数排序，高亮推荐打出的牌。
- **牌型图鉴**：按玩法整理从低倍到高倍的常见胡牌牌型，直接用麻将牌面直观展示。
- **纯静态运行**：全部计算在浏览器本地完成，无需后端服务器或账号登录。

## 技术栈

- React 19 + TypeScript + Vite 8 + Tailwind CSS 4
- Vitest + Testing Library（核心引擎与页面交互测试）
- 2.5D 玉石/象牙立体麻将牌体 + 本地化矢量牌面

## 本地开发

需要 Node.js 22+（推荐使用 `pnpm`，也可使用 `npm`）：

```sh
pnpm install
pnpm dev
```

## 测试与构建

```sh
pnpm test
pnpm typecheck
pnpm build
```

构建产物位于 `dist/`，可直接部署至 **Cloudflare Pages / Workers**、**Vercel** 或 **GitHub Pages** 等任意静态托管平台。

如使用 Cloudflare Workers Static Assets（仓库已附带 `wrangler.jsonc`）：

```sh
pnpm run deploy:preview
pnpm run deploy
```

## 开源致谢

- 中式矢量麻将牌面存储在 `public/tiles/china/` 目录中，其中万子与风箭牌面基于 [samoheen/mahjong-tiles](https://github.com/samoheen/mahjong-tiles)（CC0）配色适配，筒子、二～九条与白板为 CC0 原创重绘，「一条（幺鸡）」矢量化自 Wikimedia Commons [File:Mahjong_eg_Tsingtao.jpg](https://commons.wikimedia.org/wiki/File:Mahjong_eg_Tsingtao.jpg)（作者 `Cangjie6`，[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)）。
- 台式 / 港式矢量麻将牌面来自开源公共领域（CC0）项目 [samoheen/mahjong-tiles](https://github.com/samoheen/mahjong-tiles)，已本地化存储在 `public/tiles/taiwan/` 与 `public/tiles/hongkong/` 目录中。
- 日本矢量麻将牌面来自开源公共领域（CC0）项目 [FluffyStuff/riichi-mahjong-tiles](https://github.com/FluffyStuff/riichi-mahjong-tiles)，已本地化存储在 `public/tiles/` 目录中。
- 站点 Logo 书法字体使用 [Ma Shan Zheng](https://fonts.google.com/specimen/Ma+Shan+Zheng)（SIL Open Font License）。
