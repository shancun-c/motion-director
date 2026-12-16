# v0.2.0 版本实测 · Release test results

[中文首页](../README.md) · [English](../README.en.md) · [复现与测试 · How to verify](verification.md) · [制作日志 · Production notebook](development.md)

2026-12-16 · 本轮在一台 Apple Silicon Mac 上完成。版本、依赖和测试命令见[验证说明](verification.md#requirements)。这里只汇总已测范围。每个项目的 `review.md` 另列画面问题和取舍。

These are observations from one machine. The source archive contains the recipes and tests. Finished movies and review evidence live separately. Use the project-specific review logs to inspect the design decisions.

## 新片与试字 · New films and typography

本次复核包含早期节目的 11 个项目、新增的 3 个项目和重新生成的 8 套片头。下方的旧版结果保留当时的范围。[镜头与选字](art-direction.md)记录了样张、改动和参考来源。[复测步骤](verification.md)列出工具与命令。

| 对象 · Scope | 结果 · Evidence |
| --- | --- |
| 片库 · Screening | 14 个项目共 22 份成片，另有 16 份横竖片头。38 MP4s at 30 fps, 13,218 decoded frames, 440.6 seconds. All 2,303 review PNGs matched their source frames. Four earlier review flags remain below. |
| 新作 · Three films | [逐风](../examples/upwind/review.md)、[洄游](../examples/homeward/review.md)、[声迹](../examples/signal/review.md)的横竖版共 2,940 帧，662 张审片原图。All six played through muted at normal speed in Chrome with no reported drops or waits. Each pair had identical decoded stereo samples. |
| 镜头 · Shots | 帆标到船身的轮廓交并比为 0.882 和 0.883。双鱼绕开题字的末段，逐帧检查横竖各 170 帧。Compared 455 waveform bars per format against the decoded recording. The four accents land at frames 105, 126, 150 and 177. |
| 字体 · Type | 1,061 条离线目录记录，15 个内置字体文件从原件逐字节复现。在同一面旗上切换 8 款字，每款取 3 帧。The browser and Studio agreed on 352 pairing and tracking cases. The copied command recreated the portrait proof at the same frame. An external TTF, OTF and a TTC member were tested separately. |
| 交接 · Handoffs | 核对 38 份工程压缩包中的 3,553 项，随片的预览另比对 2,259 个文件。Five archives include masters. The rest carry editable inputs and need the renderer to produce a new master. |
| 声音 · Audio | 35 份含声，3 份有意静音。Measured integrated loudness ranged from −21.8 to −17.2 LUFS. Highest true peak was −2.2 dBTP. Browser playback counters do not assess the mix. |
| 交互 · Browser | 220 处放映画面布局、66 个批注位置、137 个章节起点。Tested 14 inventory layouts, 56 filters and all 38 digest searches. The extracted screening also passed the layout, cue and chapter checks. |
| 回归 · Regression | 258 项 Python 测试在含可选依赖的环境中通过。With site packages disabled, 249 passed and 9 were skipped. |

[系统字体与推荐搭配的定帧对照](type-pairs.jpg)采用同一台 Mac 上 Chrome 的实际渲染。展厅覆盖 204 组画面、20,280 帧和 816 次跳帧比对。The two columns of each study use the same words, format and frame. At frame 86, each of the 33 decoded title and caption regions across 16 edits was closer in mean absolute grayscale error to the bundled preview than to the system version. A different system font can change the left column.

### 竖排字距 · Vertical spacing

用同一帧的“海岸”在 8 款中文字体上测试 −0.08、0、0.30 em。原先字距只让字列左右漂移。修订后，205 像素字号的上下两字从最紧到最松拉开 77.9 像素，横向位置不变。`tests/typebook.cjs` 会重测间隔与对齐，并检查副题是否碰到主标题。

另外将试字板的自选搭配导出为 1080 × 1920 的四秒短片，使用铁蒺藜体与 PreTesto，字距分别为 0.003 和 0.077 em。对照浏览器原图与 MP4 解码帧，逐个检查“海”“岸”和副题进入阅读区间后的 178 个文字框。For this dark-on-light proof only, thresholding both grayscale images below 145 gave a minimum intersection over union above 0.990 inside the padded text boxes. This measures the ink’s position. Readability and style still need a viewer.

## 上一轮 · Earlier screening

| 对象 · Scope | 结果 · Evidence |
| --- | --- |
| 独立安装 · Clean setup | 在隔离的个人目录安装 Skill，以空 npm 缓存和带中文、空格的路径运行中英文快速开始。Two language runs produced four 120-frame MP4s and two verified handoffs. The first renderer setup needed internet access. |
| 回归 · Regression | Skill 格式校验、带可选依赖的 240 项 Python 测试及依赖一致性检查通过。See the [test commands](verification.md#automated-tests) for the two dependency profiles. |
| 旧习作 · Legacy study | 重新导出横竖版各 180 帧，复看各 27 张采样及声音。Both original six-second edits played through in Chrome. They are excluded from the new collection. |
| 放映 · Collection | 9 个工程和 2 个习作共 16 份导出，另有 6 组横竖片头。28 MP4s at 30 fps, 9,798 frames, 326.6 seconds, 25 soundtracks. The two green sculpture studies and the motion trace are silent by design. |
| 实播 · Playback | 独立解压放映包，Chrome 159 逐片静音 1 倍播放。All 28 files reached the end, with 9,798 reported frames, zero drops and zero buffering events. The 25 audio reports ranged from −21.3 to −17.2 LUFS integrated. The highest measured true peak was −2.2 dBTP. |
| 工程 · Handoffs | 28 个 ZIP 共 3,009 项，其中 5 份包含成片、审片和收据。The other 23 handoffs carry editable projects. A source-only package requires its matching tools and a separate rebuild for a reproduction test. |
| 组件 · Library | 33 个动效、6 个视觉方向、20 种合成音色。The gallery exercised 180 scene configurations, 17,640 draws and 720 pixel comparisons after seeking. |
| 预览 · Studio | 25 份预览分别检查 6 次定位和 2 次播到结尾。The preview tree matched all 2,317 corresponding archive entries, including title previews. The three native sculpture exports have no web renderer. |
| 审片 · Review | 每镜首、中、末及中间采样，另看难点附近的连续帧。Full-frame RGB hashes matched the source frame for each of the 1,593 review PNGs. Editorial approval remains open. |

## 重建证据 · Reproduction

- **Studio**　从独立安装的工具重做 25 份导出，逐一核对工程、预览、成片和报告。四秒《折返》初版采用较早的画布设置。现版连续两次导出一致，120 帧的风标位置及尺寸与旧版相同。All 25 delivered Studio movies matched their rebuilds byte for byte. [The motion study](../skills/motion-director/references/study.md#rebuild-one-visible-span) reused 26 keys from Solar Loom frames 240–359. All 120 centres were found. Mean and peak errors were 0.259 and 0.779 pixels on a 384 × 216 grid. This measures the projected path only.
- **三维 · Space**　[日织](../examples/sculpture/README.md)采用 Metal，每像素 128 次采样。两版[青籽](../skills/motion-director/references/space.md#render-a-four-second-study)用 CPU，每像素 32 次。重建的三份文件与早期封装仅有码率字段差异。The 840 decoded frames, audio samples and presentation times matched. All 840 video and 939 audio packets also matched by timestamp, duration, size and content hash. Remuxing with stream copy reproduced the three delivery files exactly on this machine.
- **图表 · Charts**　[涨跌之间](../examples/basis/review.md)逐版核对 615 帧中的方格数，停稳时依次为 100、80、96、80、100。[青屿潮高](../examples/plotter/review.md)直接使用随附的教学 CSV，缺测段提笔。Both CSV exports matched the examples, including the gap in the line. Five different one-frame defects were located in each control copy. These are deliberately simulated data.
- **文字 · Text**　七组测试缺陷覆盖 88 帧，全阅读窗检查均检出。稀疏抽查漏过了一处单帧遮挡。Four frame notes on a damaged copy survived download, reimport and comparison against 20 aligned picture pairs. The [stroke test](../skills/motion-director/references/visibility.md) needs source information. It can miss changes outside the sampled strokes or reading windows.

## 保留的审片提示 · Four flags to inspect

帧号从 0 开始，表中列到最后一帧。Frame numbers are zero-based and inclusive.

| 版本 · Edit | 帧 · Frames | 复看后的判断 · Editorial observation |
| --- | --- | --- |
| [TIMBRE 01 竖版](../examples/timbre/review.md) | 393–416 | 让观众读完裁切后的 3.33 秒。The trim length remains readable before the next touch. |
| [夜邮](../examples/night-post/review.md) | 673–709 | 片名停留，邮票里的鸟仍在动。The title holds while a small flock continues moving. |
| [把远方带回来 横版](../examples/souvenir/review.md) | 51–53 | 邮戳抬起，纸面印迹保留。The stamp lifts rapidly and the impression remains. |
| [把远方带回来 竖版](../examples/souvenir/review.md) | 50–57 | 更窄的取景放大了同一动作。The tighter framing makes the lift more prominent. |

审片报告保留这些提示。截帧、正常速度的静音播放、分段听审和程序测量分别记录。未完成其他操作系统、实体手机、监听音箱、发布平台转码与外部观众验收。自动检查无法代替对叙事、品牌、可读性和权利的判断。

Playback counters describe the browser on this Mac. Audio was reviewed separately in segments. A real-time human viewing with sound, other devices, platform transcodes and independent audience review remain open. Check licenses and the actual delivery cut before publishing.
