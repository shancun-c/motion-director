# Motion Director

[English](README.en.md) · [安装与第一条短片](#开始制作) · [示例工程](#拆开看九个工程) · [动效目录](skills/motion-director/references/library.md) · [更新记录](CHANGELOG.md)

把一句创意、一段文案或已有素材交给 Codex，做成可修改的动态设计短片。你可以先选方向，也可以委托它完成分镜、画面、声音、横竖版和带时间码的审片记录。

![首排是录音器、蓝色陶瓷装置与百分比图解。第二排是夜行列车、展览导览与两条价格路径。均取自实际导出。](docs/screening.jpg)

**0.2.0 开发版** · 33 个动效，6 套视觉方向，20 种合成音色。代码包包含工具和可重建的场景，影片与审片原图单独存放。已发布的 [v0.1.0](https://github.com/shancun-c/motion-director/releases/tag/v0.1.0) 保留了早期 6 秒习作，功能与本页不同。

## 给 Codex 的委托

**先选方向**

> $motion-director 为播客《岛的声音》设计开场。用同一句标题试三种构图，每种给开头、变化点和落版各一帧。推荐一版，等我选定再继续。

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

1. 看 `wide/master.mp4` 和 `tall/master.mp4`，分别核对标题、主体、边距和声音。竖版需要作者给出独立构图，内置六个片头均有两种布局。
2. 打开各自的 `review/index.html`，逐镜检查首、中、末帧和切口附近的连续帧。听完声音，在 `review/notes.md` 记录判断。程序只检查可观测的信号，`editorial_review` 始终留待审阅。
3. 解压 `island-wide.zip`，检查 `source/` 和 `preview/preview.html`。示例命令只打包横版。竖版打包加 `--portrait --render tall`，另取文件名。带素材工程先读[交接规则](skills/motion-director/references/handoff.md)。

## 拆开看九个工程

每个示例都有分镜、可编辑的画面与声音设计、重建方法和实际审片记录。需要上游影片的工程注明了制作顺序。

| 工程 | 时长与画幅 | 值得拆开的镜头 |
| --- | --- | --- |
| [Timbre 01](examples/timbre/README.md) | 26 秒 · 横竖 | 用 WebGL 画一台录音器，跟着按键进入波形和裁切动作。 |
| [青屿潮高](examples/plotter/README.md) | 18 秒 · 横竖 | 从两列 CSV 驱动绘图笔、音高和读数。时间间隔真实反映表格，遇到缺测就提笔。教学模拟。 |
| [涨跌之间](examples/basis/README.md) | 24 秒 · 横竖 | 用方格解释 100 → 80 → 96，验证每一步的基数。教学模拟。 |
| [日织](examples/sculpture/README.md) | 20 秒 · 横 | 沿着一颗朱红漆珠穿过 40 枚蓝色瓷环，观察光影和景深。 |
| [夜邮](examples/night-post/README.md) | 24 秒 · 横 | 用一根桥梁把镜头带进车厢，水面倒影和铁轨节拍跟随列车。 |
| [把远方带回来](examples/souvenir/README.md) | 21 秒 · 横竖 | 把录音键接到邮戳。复用三部片，补拍新镜头，用声音提前带切。 |
| [先高，还是先低？](examples/candles/README.md) | 19 秒 · 横 | 两条不同路径生成相同的 K 线。教学模拟，逐帧检查高低点。 |
| [芽历](examples/yali/README.md) | 9.6 秒 · 竖 | 从四次快门展开植物相册，静音时仍能看懂功能。 |
| [观察手记](examples/field-notes/README.md) | 16 秒 · 横 | 并排讲解两种画幅，局部放大框和原片逐帧对齐。 |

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

阅读[维护与验证说明](docs/verification.md)了解依赖、常见问题、测试与打包。[候选版实测](docs/validation.md)列出可复现的结果和四处保留的审片提示。[研发记录](docs/development.md)保留了失败样本、修正和测量限制。问题报告请提供最小复现、环境和时间码，移除客户素材与个人信息。

原创代码和示例采用 [MIT](LICENSE)。外部工具、字体与素材各自适用原许可。渲染依赖在项目内安装。公开前检查原文件、字体嵌入、客户文案、画面和声音的授权。只运行可信工程的脚本。
