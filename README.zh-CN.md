# Locus Hub

[English](README.md) · [投稿指南](CONTRIBUTING.zh-CN.md) · [公式与数值验证](examples/FORMULAS.md) · [目录协议](PROTOCOL.md) · [安全说明](SECURITY.md)

Locus Hub 汇集可查看源码的指标。每个目录包含独立公式、双语说明、更新记录和可重复的数值检查。设置预警前，请对照实时值与确认值的区别。

[浏览全部 11 个指标](https://locuschart.com/hub/) · [签名目录](https://locuschart.com/hub/v1/latest.json) · [Ed25519 验签公钥](catalog-v1.pub)

使用 [Locus 0.4.6](https://github.com/HZXJason/Locus/releases/tag/v0.4.6) 或更高版本即可同步、预览和安装社区指标。0.4.5 用户仍可在官网查看源码和合成行情预览。

## 首批指标

| 主图 | 观察重点 |
| --- | --- |
| [三窗均线确认](indicators/hzxjason/horizon-stack/) | 三个互不重叠的回看长度与前一根 K 线的排列 |
| [路径效率自适应通道](indicators/hzxjason/efficiency-channel/) | 方向位移与总路径长度的比值 |
| [前收确认 ATR 通道](indicators/hzxjason/atr-rails/) | 新 K 线开始前已经确定的边界 |
| [前区间突破](indicators/hzxjason/prior-range/) | 当前价与先前完整区间的高低点 |
| [量价联合提醒](indicators/hzxjason/confluence-watch/) | 可供预警读取的盘中条件与上一根确认条件 |
| [跨分钟均线确认与预览](indicators/hzxjason/minute-blocks/) | 连续一分钟图上完整区块与形成中区块的差异 |

| 副图 | 观察重点 |
| --- | --- |
| [成交量异常倍数](indicators/hzxjason/volume-surprise/) | 成交量相对先前基准的变化 |
| [波幅压缩与扩张](indicators/hzxjason/range-pulse/) | 短期真实波幅与长期基准的差异 |
| [相对强弱区间定位](indicators/hzxjason/strength-window/) | RSI 在最近区间中的位置 |
| [双收盘斜率状态](indicators/hzxjason/slope-regime/) | 标准化斜率在连续收盘时的状态 |
| [量加权收盘位置](indicators/hzxjason/participation-balance/) | 以成交量为权重的收盘价区间位置 |

预览图和数值测试使用[合成样本](tools/wave.mjs)。盘中数据会变化，图示仅展示算法效果。指标不会下单，也不承诺收益。

## 在 Locus 中使用

打开「技术指标 → 社区」，选择「仅同步一次」或「开启每 6 小时同步」。搜索 `hzxjason/atr-rails`，阅读源码、参数和版本说明，安装后添加到图表。已安装的版本可离线使用，升级会保留已有引用。需要自定义时选择「编辑副本」。下一次成功同步后，已撤销的版本会停用。

在自编公式编辑器的脚本菜单选择「分享至 Locus Hub」。本机检查通过后逐项预览并导出投稿包，再按[投稿指南](CONTRIBUTING.zh-CN.md)提交 GitHub PR。导出只保存本地文件，直接送审尚未开放。

## 本地检查

在可信工具目录中使用 Node.js 22.15 或更高版本。

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run validate
node tools/wave.mjs
```

上述命令负责静态校验并生成 256 根合成 K 线。审核人员会另行在隔离环境中编译并运行公式。[维护手册](MAINTAINERS.md)涵盖授权、签名、下架和恢复。

[MIT 许可](LICENSE)适用于 Hub 原创工具、文档及 HZXJason 的首批 11 个原创指标。后续投稿保留各自声明的许可，逐项核实权利。Locus 桌面软件、公式与图表引擎、行情数据、第三方移植作品和品牌均不在授权范围内。
