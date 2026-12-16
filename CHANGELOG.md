# Motion Director · 更新记录

[中文使用说明](README.md) · [English guide](README.en.md) · [验证与维护 · Verification](docs/verification.md) · [实测记录 · Results](docs/validation.md)

## [0.2.0](https://github.com/shancun-c/motion-director/releases/tag/v0.2.0) · 2026-12-16

从一条六秒习作到十二个可编辑工程。现在可以用同一份文案试构图与字体，分别制作横竖版，在成片上批注，再按帧复查改稿。

The release brings 12 editable productions, a bilingual screening room and a frame-by-frame review workflow. Compare type in motion, compose separate landscape and portrait cuts, then check the revision against the original.

[安装包 · Skill](https://github.com/shancun-c/motion-director/releases/download/v0.2.0/motion-director.zip) · [源码包 · Source](https://github.com/shancun-c/motion-director/releases/download/v0.2.0/motion-director-source.zip) · [离线放映包 · Screening](https://github.com/shancun-c/motion-director/releases/download/v0.2.0/motion-director-screening.zip) · [SHA256SUMS](https://github.com/shancun-c/motion-director/releases/download/v0.2.0/SHA256SUMS)

### Added / 新增

- **三部短片** · [逐风](examples/upwind/README.md)、[洄游](examples/homeward/README.md)、[声迹](examples/signal/README.md)。增加双鱼、光丝与水滴音色。A [screening room builder](tools/premiere.py) assembles six masters with shot notes and editable projects.
- **画面试字** · [free-font](https://github.com/jaywcjlove/free-font) 离线索引、15 款内置字体、8 套双语搭配和指定帧换字。分屏同步播放系统字和所选字体，主副标题分别调整字距。可按需试排单个原件，记录文件摘要与许可。[Type in motion](skills/motion-director/references/typography.md) covers script selection, custom trials and the fixed-frame comparison.
- **导演与分镜** · 六种委托模式。可比较同一标题的多个构图，也可按镜头采样，自选帧号并叠加安全框。Six request modes, live style boards, shot samples and framing overlays. See [direction](skills/motion-director/references/direction.md) and [boards](skills/motion-director/references/studio.md#proofs).
- **动效与风格** · 八类 35 个组件、八套可改写的横竖片头。中英文检索、参数说明、示例代码、独立工程和可离线使用的互动展厅。Searchable components, eight independently composed title treatments and a [bilingual gallery](skills/motion-director/references/library.md).
- **制作** · 按绝对帧绘制 Canvas 和 WebGL，支持本地字体、图像、视频、字幕、镜头表、单独竖版素材和取景轨迹。A [Studio](skills/motion-director/references/studio.md) for deterministic drawing and [shot-list editing](skills/motion-director/references/sequence.md) with picture and sound handles.
- **CSV** · 从表格选取时间和读数两列，生成可编辑横竖短片。按实际时距绘图，缺口保留，支持从 MP4 复查曲线和读数。Build and [check a plotter film](skills/motion-director/references/series.md) from selected CSV observations.
- **空间** · 可编辑的实体圆环装置，提供 CPU 与 Metal 两条渲染路径。A [procedural 3D rig](skills/motion-director/references/space.md) with moving cameras, cast shadows, focus, motion sampling and projected clearance checks.
- **声音** · 21 种原创合成音色、节拍和帧定位、同期声、口播避让、浮点分轨、试听与 WAV 导出。Built-in synthesis, cue timing, ducking, [stem audition](skills/motion-director/references/sound.md#audition) and [pause-based alignment](skills/motion-director/references/takes.md) for supplied lines.
- **参考片** · 测量镜头边界候选、运动、色彩和声音落点，用原创新画面重演轨迹并复测。[Measure and reconstruct](skills/motion-director/references/study.md) a visible subject while separating measurements from interpretation.
- **画面批注** · 在双语审片页上点选原图位置、记录意见。改稿后用批注定位前后帧，并排放大同一区域。Export [frame notes](skills/motion-director/references/review.md#frame-notes) bound to a master and carry them into a revision comparison.
- **修订与交接** · 对比两版画面，按相同条件复查声音、笔画和受保护帧段。工程包附清单和摘要，可另做便携放映目录。[Compare and recheck](skills/motion-director/references/review.md#recheck-a-revision) cuts, verify [source packages](skills/motion-director/references/handoff.md) or export a [viewing edition](skills/motion-director/references/library.md#portable-screening).
- **交付清单** · 批量核对放映目录。逐帧解码，比较审片 PNG 与对应帧，核对可编辑工程和已链接的预览。A [bilingual delivery index](skills/motion-director/references/handoff.md#delivery-index) with per-file digests, matched stills and links to flagged frames.
- **安装与分发** · [本地打包](docs/verification.md#package-from-git)从已提交的源码生成安装包、源码包和可选放映包，附两种语言的离线下载页与文件校验值。The committed snapshot produces separate install, source and optional screening archives with bilingual offline instructions and SHA-256 checksums.
- **示例** · [十二组原创工程](README.md#拆开看十二个工程)，含条件说明、镜头设计、重建步骤和制作反馈。Twelve worked productions cover product films, simulated charts, 3D, animated illustration and editing.

### Changed / 改进

- [游墨片头](docs/art-direction.md)的竖排字距沿中轴展开。英文副题保留独立基线，避免在鱼尾转身时相碰。The vertical title stays centred as spacing changes. The caption stays clear of the turning tail.
- [审片](skills/motion-director/references/review.md)保留原分镜必填字段。可增加帧间异常、分区运动、预期停顿、文字边界、阅读窗口、可见笔画、字幕、音量和声画落点检查。The new evidence view links frame ranges, overlays and source measurements to actual decoded frames. Technical success leaves editorial acceptance pending.
- 修复重复定位时的缓存差异、快门曝光时的子帧读取、连续镜头的 WebGL 上下文复用、竖版取景映射与音轨偏移处理。Production fixes cover reverse seeks, subframe sampling, graphics contexts, portrait crop mapping and audio offsets. [制作日志 · Production log](docs/development.md)
- 媒体输入使用独立本地文件。音视频列表请先整理成单个有权处理的文件。Prefer a single self-contained source for reliable timing and fingerprints. Referenced media and fonts require explicit inclusion in a source handoff.

### Upgrade / 升级

保留旧的可用工程、渲染器与审片依据。在新目录安装完整 Skill。旧习作继续用 [starter.py](skills/motion-director/references/hyperframes.md)。新工程用 `studio.py`。可选字体或参考分析依赖仅在需要时安装。不同版本的运行时代码会产生不同摘要，已有成片的来源证明需要保留原配套版本。

Keep the previous project, toolchain and evidence together. Install the complete skill into a fresh directory. Existing Study 01 projects still use the original workflow. New Studio projects use a locked workspace setup. When changing runtime versions, save a fresh render and evidence before creating a new receipt-bound handoff.

## [0.1.0](https://github.com/shancun-c/motion-director/releases/tag/v0.1.0)

第一版包含导演指南、三镜分镜表、基础检查与一段可编辑的六秒练习。Initial directing guide, frame plans, structural review and a six-second HyperFrames study.

[![Study 01 · A loop becomes a knot](docs/study.jpg)](https://github.com/shancun-c/motion-director/releases/tag/v0.1.0)

[横版 · Landscape](https://github.com/shancun-c/motion-director/releases/download/v0.1.0/landscape.mp4) · [竖版 · Portrait](https://github.com/shancun-c/motion-director/releases/download/v0.1.0/portrait.mp4)
