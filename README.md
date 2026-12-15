# Motion Director

[English](README.en.md) · [下载 Skill](https://github.com/shancun-c/motion-director/releases/download/v0.1.0/motion-director.zip) · [横屏样片](https://github.com/shancun-c/motion-director/releases/download/v0.1.0/landscape.mp4) · [竖屏样片](https://github.com/shancun-c/motion-director/releases/download/v0.1.0/portrait.mp4)

用 Codex 做可编辑的动态设计短片。从一句创意开始，确定画面、编排动作、制作声音，再按分镜逐项核对导出的视频。也可以只做其中一步。

[![Motion Director 样片定帧，橙色和玫红色的线条缠绕成结](docs/study.jpg)](https://github.com/shancun-c/motion-director/releases/tag/v0.1.0)

**Study 01** 是一段 6 秒的原创习作。96 条曲线从环形扭转成结，三个乐句标记形态变化。横版把标题放在左侧，竖版将它移到上方。图形、时间轴和合成音轨均可编辑。

## 安装

在 Codex 中发送下面这句话即可让它安装。

> 请用 $skill-installer 从 https://github.com/shancun-c/motion-director 的 skills/motion-director 目录安装这个 Skill。

也可以在 macOS 或 Linux 终端安装固定版本。已有同名目录时，下面的命令会保留原有文件。

```sh
git clone --depth 1 --branch v0.1.0 https://github.com/shancun-c/motion-director.git
cd motion-director
dest="${CODEX_HOME:-$HOME/.codex}/skills"
mkdir -p "$dest"
test ! -e "$dest/motion-director" && cp -R skills/motion-director "$dest/"
```

重新打开 Codex 后，在你的制作项目里输入 `$motion-director`。安装 Skill 只复制制作指南和工具，渲染依赖按项目准备。

## 从一次具体委托开始

**先定方向**

> $motion-director 给一款录音应用做 15 秒发布短片。用声波变成文字的过程表现转写。给我三个不同的镜头方案，每个出一张风格帧。我选完再做动画。

**直接交付**

> $motion-director 用我提供的 CSV 解释移动平均为什么滞后。做一条 20 秒、9:16、30 fps 的中文短片。标明时间和单位，保留原始曲线。你选择风格，交付带声音的 MP4、可编辑工程和检查记录。

**积累动效**

> $motion-director 拆解我上次做的开场动画，把文字揭示做成独立组件。保留原有节奏，用两组不同长度的中文标题测试，再输出预览。

**只审片**

> $motion-director 按 plan.json 检查 cut.mp4，重点看片尾标题、转场和声音落点。用时间码列出问题，不修改原片。

## 自己跑一遍

| 工作 | 需要什么 | 入口 |
| --- | --- | --- |
| 导演方案、分镜、参考拆解 | 创意简报或有权使用的素材 | [导演与动效复用](skills/motion-director/references/direction.md) |
| 制作示例 | Node.js 22.19+、HyperFrames、GSAP、兼容的 Chrome、Python 和 FFmpeg | [本地渲染步骤](skills/motion-director/references/hyperframes.md) |
| 其他引擎导出的短片 | Python 3.10+、FFmpeg 和 ffprobe | [分镜格式与验收](skills/motion-director/references/review.md) |

在仓库根目录运行下列命令可检查自己的恒定帧率短片。`plan.json` 按[分镜示例](skills/motion-director/references/review.md)填写。以 30 fps 为例，`--step 15` 会在每镜首、中、末帧之外，每半秒增加一次抽样。

```sh
python3 skills/motion-director/scripts/review.py plan.json cut.mp4 --out review/v1 --step 15
```

报告会核对尺寸、帧数、帧率、时间戳、时长和音轨要求。通过后，打开输出目录中的 PNG 对照画面，再连续回看并听审。`editorial_review` 初始值始终为 `pending`。脚本无法替你判断文字是否好读、数据是否正确或音乐是否踩点。

## 开发与授权

运行 `python3 -m unittest discover -s tests -v` 执行本地测试。测试需要 FFmpeg 和 ffprobe，无需安装渲染引擎。欢迎提交可复现的最小案例，请移除客户素材和个人信息。

项目代码与原创示例采用 [MIT](LICENSE) 许可证。第三方渲染工具、字体和用户素材遵循各自的许可条款。制作方法参考了 [Dominik Kundel 的公开复盘](https://x.com/dkundel/status/2131522632688291959) 与 [slash1sol 的教程](https://x.com/slash1sol/status/2132187700958572639)。本项目独立开发。
