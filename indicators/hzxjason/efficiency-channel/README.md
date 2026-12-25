# Path Efficiency Channel · 路径效率自适应通道

Separate directional movement from noise by comparing net progress with the total path traveled.

Span controls the path and deviation windows. WidthK scales the mean absolute distance to Guide. Smoothing increases from 0.08 on a flat path to 0.50 on a one-way path. The first valid channel needs Span plus one bars. Compare price with the channel to judge whether a move is large relative to recent deviations. Its boundaries change intrabar. Initial values depend on how much history is loaded.

## 路径效率自适应通道

以净位移和累计路程之比衡量方向性，让中线在单边走势中更快跟随价格。

Span 同时控制路径与偏差窗口，WidthK 调节收盘价相对 Guide 的平均绝对偏差倍数。横盘时平滑系数为 0.08，单向移动时可升至 0.50。至少需要 Span 加 1 根数据。可用上下轨判断当前移动相对近期偏差是否突出。通道会随盘中价格变化，初始值受加载历史长度影响。

## Controls · 参数与输出

- Defaults / 默认值 — span = 14, widthk = 1.6
- Output keys / 输出键 — guide, ceiling, floorline

## Reproducibility · 数值核验

Run the default settings on the 256 synthetic one-minute bars in wave-v1. Check the 18 samples in tests.json by output key and zero-based bar number. Compare the absolute difference against the listed tolerance. The preview uses the same synthetic prices. No future bars are read.

使用默认参数运行 wave-v1 的 256 根合成一分钟 K 线。按输出键与从零开始的序号复核 tests.json 中的 18 个样本，绝对误差不得超过各项给定容差。预览也仅使用这组模拟数据。公式不读取未来 K 线。

Original Locus Hub example · Locus Hub 原创示例 · MIT · Copyright (c) 2026 HZXJason and Locus Hub contributors
