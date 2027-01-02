# Motion Director

**[▶ 在线放映室](https://shancun-c.github.io/motion-director/)** · [English](README.en.md) · [安装与第一条短片](#开始制作) · [示例工程](#拆开看十二个工程) · [动效目录](skills/motion-director/references/library.md) · [更新记录](CHANGELOG.md)

把一句创意、一段文案或已有素材交给 Codex，做成可修改的动态设计短片。你可以先选方向，也可以委托它完成分镜、画面、声音、横竖版和带时间码的审片记录。

<a href="https://shancun-c.github.io/motion-director/"><picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/premiere.jpg">
  <source type="image/webp" srcset="docs/premiere.webp">
  <img src="docs/premiere.jpg" alt="逐风的帆旗、洄游的双鱼题字和声迹的录音器。来自三部原创竖版短片。" width="100%">
</picture></a>

点上图进入放映室。也可以看[《洄游》竖版](https://shancun-c.github.io/motion-director/#films/homeward/2)、[《声迹》横版](https://shancun-c.github.io/motion-director/#films/signal)，或[用自己的片名试字](https://shancun-c.github.io/motion-director/#type/current/tall)。网页版按需加载，原画质成片收在下方的离线放映包里。

[逐风](examples/upwind/README.md) · [洄游](examples/homeward/README.md) · [声迹](examples/signal/README.md)　上图剪自三条竖版成片。[看静帧](docs/premiere.jpg) · [看八款字印上同一面旗](docs/lettering.jpg) · [镜头与字体的设计取舍](docs/art-direction.md)

**[v0.2.0 正式版](https://github.com/shancun-c/motion-director/releases/tag/v0.2.0)** · 35 个动效，8 套视觉方向，15 款内置字体，21 种合成音色。

| 想做什么 | 下载 | 解压后 |
| --- | --- | --- |
| 先看看效果 | [离线放映包](https://github.com/shancun-c/motion-director/releases/download/v0.2.0/motion-director-screening.zip) · 约 1.05 GB | 打开 `motion-director-screening/index.html`，看 38 条成片与片头，试字、试听。 |
| 用 Codex 制作 | [Skill 安装包](https://github.com/shancun-c/motion-director/releases/download/v0.2.0/motion-director.zip) | 按[安装步骤](#装进-codex)放好 `motion-director` 文件夹。 |
| 改写示例、参与开发 | [完整源码包](https://github.com/shancun-c/motion-director/releases/download/v0.2.0/motion-director-source.zip) | 从 `motion-director-source/README.md` 开始，内含 12 个示例工程和测试。 |

[SHA-256 校验清单](https://github.com/shancun-c/motion-director/releases/download/v0.2.0/SHA256SUMS) · [更新与升级说明](CHANGELOG.md) · [v0.1.0 早期习作](https://github.com/shancun-c/motion-director/releases/tag/v0.1.0)

## 给 Codex 的委托

**先选方向**

> $motion-director 为播客《岛的声音》设计开场。用同一句标题试三种构图，每种给开头、变化点和落版各一帧。推荐一版，等我选定再继续。

**在画面里选字**

> $motion-director 用「游墨」为《洄游》做片头。保持双鱼、镜头和文案不动，比较手书、宋体和系统字。让我看到鱼尾最靠近题字的那一帧，再给一张竖版落版。

**直接制作**

> $motion-director 给虚构的口袋录音器拍一支 20 秒短片。让一声按键引出沿途听见的声音。你决定视觉方向。分别设计横、竖版，交付带声音的 MP4、可编辑源工程、关键帧和修正记录。

**只处理一个环节**

- `$motion-director 用 readings.csv 里的日期、读数两列制作数据短片。数据为教学模拟，单位摄氏度。按时间间距绘图，缺失值保留断线，对照原表检查横竖成片。`
- `$motion-director 只做一个双指裁切波形的镜头。手指抬起后留半秒看选区。给可拖动的预览和可复用参数。`
- `$motion-director 分析我有权使用的转场，量出主体的运动轨迹，用原创图形重演。把实测、推断和未知项分开。`
- `$motion-director 把现有工程的标题改成两行。保留剪辑和声音，比较两版画面与音轨，另存新版。`
- `$motion-director 只审片。对照 plan.json 看 cut.mp4，列出时间码、影响、证据和建议，保留原片。`

## 开始制作

### 装进 Codex

从包含本页的源码目录，把 [skills/motion-director](skills/motion-director/SKILL.md) 整个复制到 Codex 的个人技能目录。若拿到的是独立 Skill ZIP，解压后直接使用其中的 `motion-director` 目录。重新打开 Codex，在制作项目中输入 `$motion-director`。

macOS、Linux 可在**源码根目录**执行下列命令。已有同名目录会停止复制。升级前请保留旧版和自定义修改。

```sh
export SKILL="${CODEX_HOME:-$HOME/.codex}/skills/motion-director"
python3 -c 'import os, shutil
shutil.copytree("skills/motion-director", os.environ["SKILL"],
                ignore=shutil.ignore_patterns("__pycache__", "*.pyc", ".DS_Store"))'
```

也可以直接在源码目录试用。此时将上面的安装步骤换成 `export SKILL="$PWD/skills/motion-director"`。后续请在同一个终端进入空的制作目录，在里面运行命令。

### 先看片头

准备 Python 3.10+ 和本地浏览器。第一组命令可离线运行，无需 npm。

```sh
python3 "$SKILL/scripts/gallery.py" --out gallery
python3 "$SKILL/scripts/studio.py" new island --style nocturne \
  --title "岛的声音" --subtitle "Island Frequencies"
python3 "$SKILL/scripts/studio.py" preview island --out proof --short-side 540
```

打开 `gallery/index.html` 试听音色、试排标题、搜索“波形”或复制组件提示词。打开 `proof/preview.html` 播放 4 秒片头，使用方向键逐帧检查。改 `island/scene.js` 的画面、`plan.json` 的分镜、`score.json` 的声音，换新的输出目录再看一版。

### 在画面里试字

在展厅点「试字」，输入自己的片名，拖到想比较的帧。点「分屏对照」拖动分界线，左侧是系统字，右侧是当前选择。播放和逐帧时两边同步，保存 PNG 只导出选定画面。主副标题可以分别换字体、调字距。按住 Shift 微调，点数值复位，随时可切回系统字对照。选定后复制建项命令。[比较八套片头的系统字与推荐搭配](docs/type-pairs.jpg)

新片头根据风格和文案选字，连同字重、字距和许可写进工程。内置 8 款中文子集和 7 款拉丁字体。搜索 [free-font](https://github.com/jaywcjlove/free-font) 的 1,061 条目录记录可以离线完成，其他字体可逐款试排，使用前请核对原始许可。[选字、补字和已有工程换字](skills/motion-director/references/typography.md)涵盖完整流程。

### 导出与核对

准备 Node.js 22.19+、npm、Chrome 或 Chromium、FFmpeg 和 ffprobe。`setup` 在新的项目目录安装锁定的依赖，首次需要下载。下次复用同一个 `TOOLS`，从 `doctor` 开始。工具版本和浏览器路径见 [Studio](skills/motion-director/references/studio.md#local-renderer)。

```sh
export TOOLS="$PWD/renderer-tools"
python3 "$SKILL/scripts/studio.py" setup --tools "$TOOLS"
python3 "$SKILL/scripts/studio.py" doctor --tools "$TOOLS"
python3 "$SKILL/scripts/studio.py" render island --tools "$TOOLS" --out wide
python3 "$SKILL/scripts/studio.py" render island --tools "$TOOLS" --portrait --out tall
python3 "$SKILL/scripts/handoff.py" pack island --render wide --out island-wide.zip
python3 "$SKILL/scripts/handoff.py" check island-wide.zip
```

1. 看 `wide/master.mp4` 和 `tall/master.mp4`，分别核对标题、主体、边距和声音。竖版需要作者给出独立构图，内置八个片头均有两种布局。
2. 打开各自的 `review/index.html`，逐镜检查首、中、末帧和切口附近的连续帧。听完声音，在 `review/notes.md` 记录判断。程序只检查可观测的信号，`editorial_review` 始终留待审阅。
3. 解压 `island-wide.zip`，检查 `source/` 和 `preview/preview.html`。示例命令只打包横版。竖版打包加 `--portrait --render tall`，另取文件名。带素材工程先读[交接规则](skills/motion-director/references/handoff.md)。

## 拆开看十二个工程

每个示例都有分镜、可编辑的画面与声音设计、重建方法和实际审片记录。需要上游影片的工程注明了制作顺序。

| 工程 | 时长与画幅 | 值得拆开的镜头 |
| --- | --- | --- |
| [逐风](examples/upwind/README.md) | 15 秒 · 横竖 | 字和布一起弯折。让旗上的三角帆在下一帧驶入海面。 |
| [洄游](examples/homeward/README.md) | 16 秒 · 横竖 | 从鱼吻的一滴墨游进月光。双鱼绕开手写题字与朱印。 |
| [声迹 · Timbre 01](examples/signal/README.md) | 18 秒 · 横竖 | 四个音画出机身波形。裁切后，同一段旋律在光丝间重新响起。 |
| [Timbre 01](examples/timbre/README.md) | 26 秒 · 横竖 | 用 WebGL 画一台录音器，跟着按键进入波形和裁切动作。 |
| [青屿潮高](examples/plotter/README.md) | 18 秒 · 横竖 | 从两列 CSV 驱动绘图笔、音高和读数。时间间隔真实反映表格，遇到缺测就提笔。教学模拟。 |
| [涨跌之间](examples/basis/README.md) | 24 秒 · 横竖 | 用方格解释 100 → 80 → 96，验证每一步的基数。教学模拟。 |
| [日织](examples/sculpture/README.md) | 20 秒 · 横 | 沿着一颗朱红漆珠穿过 40 枚蓝色瓷环，观察光影和景深。 |
| [夜邮](examples/night-post/README.md) | 24 秒 · 横 | 用一根桥梁把镜头带进车厢，水面倒影和铁轨节拍跟随列车。 |
| [把远方带回来](examples/souvenir/README.md) | 21 秒 · 横竖 | 把录音键接到邮戳。复用三部片，补拍新镜头，用声音提前带切。 |
| [先高，还是先低？](examples/candles/README.md) | 19 秒 · 横 | 两条不同路径生成相同的 K 线。教学模拟，逐帧检查高低点。 |
| [芽历](examples/yali/README.md) | 9.6 秒 · 竖 | 从四次快门展开植物相册，静音时仍能看懂功能。 |
| [观察手记](examples/field-notes/README.md) | 16 秒 · 横 | 并排讲解两种画幅，局部放大框和原片逐帧对齐。 |

从源码根目录重建前三部片的六个版本与可逐帧查看的放映室。先按上面的步骤准备 `TOOLS`，然后执行下列命令。初次需渲染六条 1080p 影片并保存审片原图。后续可以复用同一份渲染记录，代码或输入变化时请指定新目录。

```sh
python3 tools/premiere.py --renders renders/masters --tools "$TOOLS" --out renders/screen
```

打开 `renders/screen/index.html`。点击导演手记回到指定帧，切换横竖版看构图变化。另见[早期作品选帧](docs/screening.jpg)。

## 按任务找工具

| 需要 | 入口 |
| --- | --- |
| 把文案变成可检验的镜头，比较三套方案 | [导演方法](skills/motion-director/references/direction.md) · [分镜与风格板](skills/motion-director/references/studio.md#proofs) |
| 找动作、扩展组件、做离线展厅 | [动效和风格](skills/motion-director/references/library.md) · [便携放映](skills/motion-director/references/library.md#portable-screening) |
| 做一条 CSV 数据短片 | [读表、配乐、反查实际成片](skills/motion-director/references/series.md) |
| 处理素材、片段、三维和字体 | [Studio](skills/motion-director/references/studio.md) · [剪辑表](skills/motion-director/references/sequence.md) · [三维装置](skills/motion-director/references/space.md) |
| 编曲、调分轨、对录音和字幕 | [声音](skills/motion-director/references/sound.md) · [停顿对稿](skills/motion-director/references/takes.md) · [字幕](skills/motion-director/references/captions.md) |
| 分析有权使用的参考片、重演运动 | [测量与重演](skills/motion-director/references/study.md) |
| 检查成片、定位遮挡、复查改稿 | [审片](skills/motion-director/references/review.md) · [画面批注](skills/motion-director/references/review.md#frame-notes) · [可见性](skills/motion-director/references/visibility.md) · [修订复查](skills/motion-director/references/review.md#recheck-a-revision) |
| 批量核对成片、审片图和工程包 | [交付清单](skills/motion-director/references/handoff.md#delivery-index) |

## 开发与许可

阅读[维护与验证说明](docs/verification.md)了解依赖、常见问题、测试与打包。[版本实测](docs/validation.md)列出可复现的结果和四处保留的审片提示。[研发记录](docs/development.md)保留了失败样本、修正和测量限制。问题报告请提供最小复现、环境和时间码，移除客户素材与个人信息。

原创代码和示例采用 [MIT](LICENSE)。外部工具、字体与素材各自适用原许可。渲染依赖在项目内安装。公开前检查原文件、字体嵌入、客户文案、画面和声音的授权。只运行可信工程的脚本。

### 保持时间轴的淡入淡出转场

在 `plan.json` 中可选配置 `transitions`：`{"after":"quotes","out":8,"in":8,"color":"#0B1B26","curve":"smooth"}`。转场使用原镜头首尾帧而非缩短或移动剪辑：前镜头从原画淡至纯色，后镜头由同一纯色淡回原画。两侧至少两帧，支持 linear/smooth/glide/sine，按镜头顺序配置且不得重叠。导演时间轴的标记菜单可直接跳转到转场开始、切点和结束。声音、字幕、动画事件、镜头长度保持原时间轴，声明式字幕绘制在转场上方。布局检查仅覆盖源场景几何位置，不能保证转场期间文字可见，请为阅读文字留出足够的完整显示时间，并检查转场采样画面。

### 中文保证金短片
`skills/motion-director/assets/templates/margin-cn` 是原创中文三镜头讲解：10万元名义价值、10% 或 15% 初始保证金及多头下跌 1% 的假设损失。运行 `python3 skills/motion-director/scripts/variants.py skills/motion-director/assets/templates/margin-cn skills/motion-director/assets/templates/margin-cn/batch.json --out renders/margin-cn --preview`，生成横竖版并可在导演预览调整比例、颜色。使用本机 PingFang SC、Microsoft YaHei、Noto Sans CJK SC 等中文字体回退，不附带字体文件；不同宿主字形可能有差异，输出前检查字形及阅读时间。示例不代表实时行情、实际保证金规则或交易建议。

### Frame-accurate caption review

The standalone director preview now lists compiled SRT, VTT or JSON cues in the **Caption review** panel, including sidecar-only tracks. The current painted frame displays every overlapping cue; select a cue to jump to its first frame, its last visible frame or the first frame after its half-open interval (disabled at the edit end). Reading-speed and compiler warning codes are visible in the cue selector. The Chinese margin template includes a scenario-neutral original caption draft. This reviews authored timing and text, not spoken-audio alignment or transcription; the example stays silent. No source cue or rendering clock is modified.

### 按字幕帧区间装配真实旁白

先录制每条字幕对应的 `cue-1.wav`、`cue-2.wav` 等（48kHz、单声道、16位PCM），再运行：

```sh
python3 skills/motion-director/scripts/narration.py project/plan.json --clips recordings --out narration-output
```

每段必须完整放入该字幕的半开帧区间；超长、空音频或重叠区间会拒绝，不自动截词、压缩语速或修改剪辑。短余量填静音。输出 `narration.wav`、`score.json` 和含采样边界及PCM摘要的验收记录。复制前两者到独立的项目副本并将 plan.audio 设为 required，即可用 studio.py preview 检查旁白、字幕与动画。验收仅验证音频放置，并不识别发音、文本或语义；交付前须实际听审。

### 音轨波形与逐帧审阅

Studio 有声预览显示母带 PCM 单声道混合峰值包络、字幕覆盖区间与分镜轨道。点击波形可暂停并定位画面及本地 WAV；键盘移动可使用帧滑块或方向键。当前帧显示单声道混合峰值 dBFS，明确区分零峰值。长片以最大值分桶显示，但定位仍按逐帧进行。此功能并非立体声响度测量、语音识别或转录，旁白仍需实际听审；无声预览不显示波形。

### 非破坏字幕时间轴编辑

在 Studio 字幕审阅面板选择字幕，输入包含起始帧和不包含的结束帧，点击 Apply timing 即时更新画面与字幕轨道。需保持起始帧顺序及片长边界；重叠允许并明确计数，不静默消除。Reset all timing 恢复原时间码；Download caption draft 下载保留文字、位置的版本 1 帧制 JSON。将新稿保存到独立项目副本，修改 `plan.captions.file` 并重新运行 Studio 预览或 `captions.py`，生成新字幕及阅读与布局诊断。旁白和 WAV 不会随字幕时间码改变，需重新检查同步。此功能不编辑文字、不覆盖原稿。借鉴 Remotion 字幕编辑与 Motion Canvas 时间事件的交互思路，独立实现。
