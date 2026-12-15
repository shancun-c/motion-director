# 审片记录 · Which came first?

教学模拟，19 秒，1920 × 1080，30 fps。以字幕标明的两条路径为准。帧号从 0 起，时间以成片开头为准。

| 时间与帧 | 首稿发现 | 处理与核对 |
| --- | --- | --- |
| 1.17 s，35 | 辅助光轨穿过标题 | 弧线改在上下方收尾，保留两枚不同颜色的光点。复看标题和 72–87 帧。 |
| 5.33 s，160 和 9.20 s，276 | 极值编号盖到刚抵达的光点 | 编号移到折线外侧。两侧按价格轴重新量取，检查到达前后相邻画面。 |
| 7.20 s，216 | 当前价回到开盘时，实体厚度接近零 | 以白色横线标平，保留真实价格和两边相反的长影线。检查 211–220 帧。 |
| 11.87 s，356 | 收盘后停住约一秒，重叠击音偏重 | 逐项同时划出左、右四价，加长持续音并收低瞬态。重新导出后未出现停留提示。 |
| 13.20–15.80 s，396–473 | 数字转出，不能靠字符比对证明两根柱准确重合 | 查看 390–479 连续帧，先建立水平对应，再移动两根柱，最后只留一根。 |

## 测量与观看

- 工程模块版、注册版、合并进正式 Skill 后重渲的成片在测试机上摘要相同。SHA-256 为 `a578f533adf1bdf20ff64457f1e38f36380a58d5bc36616eb5a3cfc3948f75d1`。另存的 105 张抽帧包括每镜首、中、尾和转场附近。复看六处关键过程共 148 帧。全片亦检查了按顺序排列的缩览图。
- 17 个文字窗匹配，2,537 个已登记框的成片笔画检查没有提示。另读回 2,912 个价格，共 14,560 个字符格，检查 728 根柱体、632 个光点，最大边界误差 1 像素。仅对本片字形与版面有效。将第 140 帧影线、216 帧开盘数字改坏时，两处都被查出。
- 从第 569 帧向前回跳，570 帧画布与正序逐帧一致。对 858 次组件调用限制可见价格范围。模拟路径只传当时已有的前缀。合并并无数据推断含义。
- 实际 AAC 分段听完，综合响度 −18.0 LUFS，真峰值 −3.7 dBTP。六处起音量化至目标帧，659 Hz 高音在 160 帧偏左 10.62 dB，在 276 帧偏右 12.34 dB。低音反向。356、448 帧的 294 Hz 音左右差 0.13 dB。对调左右声道后，独立检查命中两处转折的四项错误。
- 独立 Chrome 播放、单独打开审片台和切换样张后复测均曾完整播完且没有报告丢帧。两次同时涉及导入、截图和归零的组合操作各观察到 2 次丢帧，原因尚未隔离。未做真人、手机或上线验收。

## Scope

The checks compare the decoded film with the two supplied teaching paths. Six accents, the changing stereo balance, visible prices, wicks, bodies and head positions were checked separately. The quote reader omits the transition between the two layouts. Reverse seek tests cover the uncompressed scene. The combined transport workflow had two runs with two dropped frames each. The standalone playback passed on the test machine.
