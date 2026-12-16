# 维护与验证 · Verification

[中文入口](../README.md) · [English](../README.en.md) · [研发与制作记录](development.md) · [版本实测 · Results](validation.md) · [Changelog](../CHANGELOG.md)

先从仓库根目录执行命令。把输出放到新的 `work/` 或 `renders/` 子目录。所有素材和浏览器预览都可能包含私人信息或项目脚本，使用可信的本地文件。下面的步骤没有发布操作。

Run from the source root. Use a fresh work folder for each pass. Keep tools, original media, renders and evidence outside the installed skill. Review executable project code and redistribution rights before sharing any artifact.

## Requirements

| 操作 · Work | 依赖与边界 · Requirements and boundaries |
| --- | --- |
| 规划、目录检索、独立片头预览 · Plan, search, built-in previews | Python 3.10+。本地 HTML 用支持 Canvas 的浏览器打开。A built-in title and the gallery work offline without npm. |
| 审片、录音、媒体 · Review, recorded sound, media | FFmpeg and ffprobe on PATH. 需要实际片源的解码器。Review uses self-contained, constant-frame-rate media. |
| 制作、分镜板、MP4 · Studio, boards, render | Node.js 22.19+, npm, a Chrome or Chromium executable, FFmpeg and ffprobe. [Locked toolchain](../skills/motion-director/assets/toolchain/package.json) includes HyperFrames 0.10.46, GSAP 3.15.1 and puppeteer-core 25.19.0. WebGL 2 for shader shots. |
| 字体 · Local font files | The 15 included faces work without extra packages. External TTF or OTF files, TTC trials and new subsets use [fontTools](../skills/motion-director/scripts/font-requirements.txt). System typefaces may vary. A different fallback can change layout. |
| 参考分析 · Vision | For measured tracking, use Python 3.12 with the [analysis pins](../skills/motion-director/scripts/study-requirements.txt). 手动看参考和普通导出无需安装。 |
| 立体装置 · Sculpture | Clang C++17 with Clang vector extensions and FFmpeg with libx264. [CPU and Apple Metal paths](../skills/motion-director/references/space.md). 该引擎专门处理带孔实体和球体。 |

本轮主机使用 macOS、Apple Silicon、Python 3.12.7、Node.js 22.22.3、Chrome 和 FFmpeg 8.1。其他系统、浏览器、字体和显卡可能出现差异。Use local smoke tests before relying on another platform. A tool version check only confirms its discovery.

## Automated tests

```sh
export SKILL="$PWD/skills/motion-director"
python3 -m unittest discover -s tests -p 'test_*.py' -v
```

基础测试包含真实的 FFmpeg 解码与合成，缺少可选模块的项目会报告跳过。检查输出中的失败、跳过与原因。For the optional font and vision cases, run in an isolated environment with Python 3.12.

```sh
python3.12 -m venv work/qa-env
work/qa-env/bin/python -m pip install -r "$SKILL/scripts/font-requirements.txt" \
  -r "$SKILL/scripts/study-requirements.txt"
work/qa-env/bin/python -m unittest discover -s tests -p 'test_*.py' -v
```

本轮在一份独立的 macOS Python 3.12 环境里遇到过 `CERTIFICATE_VERIFY_FAILED`。先确认是证书验证失败。若本机有受信任的 PEM 根证书包，可在该次 `pip install` 命令加上 `--cert` 和文件路径。本机用 `--cert /etc/ssl/cert.pem` 完成了可选依赖安装，随后运行 `python -m pip check`。保留 HTTPS 验证。

For a certificate-chain error, use a trusted CA bundle for that installation. The [pip HTTPS guide](https://pip.pypa.io/en/stable/topics/https-certificates/) describes the `--cert` option. The macOS path above is an example. Keep TLS verification enabled. The built-in titles, gallery, review desk and ordinary Studio production do not need these optional Python packages.

### Browser and picture tests

Set `HYPERFRAMES_BROWSER_PATH` to the browser executable. macOS Chrome commonly uses `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`. If `TOOLS` already contains the [project setup](../skills/motion-director/references/studio.md#local-renderer), skip the setup line and use that directory.

```sh
export TOOLS="$PWD/work/qa-tools"
python3 "$SKILL/scripts/studio.py" setup --tools "$TOOLS"
python3 "$SKILL/scripts/studio.py" doctor --tools "$TOOLS"
python3 "$SKILL/scripts/gallery.py" --out work/qa-gallery
node tests/gallery.cjs work/qa-gallery "$TOOLS"
node tests/typebook.cjs work/qa-gallery "$TOOLS"
python3 "$SKILL/scripts/boards.py" --styles nocturne cutout press \
  --title "岛的声音" --subtitle "Island Frequencies" --frames 15 62 112 \
  --tools "$TOOLS" --out work/qa-boards
node tests/boards.cjs work/qa-boards "$TOOLS"
python3 "$SKILL/scripts/studio.py" new work/qa-title --style nocturne
python3 "$SKILL/scripts/studio.py" preview work/qa-title --out work/qa-monitor
node tests/monitor.cjs "$TOOLS" work/qa-monitor
python3 "$SKILL/scripts/studio.py" render work/qa-title --tools "$TOOLS" --out work/qa-master
node tests/review.cjs "$TOOLS" work/qa-master/review
python3 tests/visibility.py --tools "$TOOLS" --out work/qa-visibility
python3 tests/strokes.py --tools "$TOOLS" --out work/qa-strokes
work/qa-env/bin/python tests/fonts.py --tools "$TOOLS" --out work/qa-fonts
```

这些测试检查重复定位、画面像素、组件动作、布局、已登记文字和笔画。另用 [Studio 的实际导出](../skills/motion-director/references/studio.md#export)测试渲染器。查阅各示例的验证说明，比较具体动作与数据，保留时间码、修正前后的画面和剩余风险。

These checks exercise the gallery, direct and reverse seeks, board previews, source layout, font loading and visible strokes. For an actual cut compare the edit plan with the decoded master. Keep the technical report, samples and a separate editorial decision.

新版审片页可以直接在画面上标注意见。用 [Frame notes](../skills/motion-director/references/review.md#frame-notes) 中的步骤导出批注，再用 `compare.py --notes` 生成两版对照目录。Run `node tests/compare.cjs "$TOOLS" fixes` on the result. Check navigation, marked coordinates, nearby frames, detail crops and a separate reply. The browser tests capture the export blob in memory. Test a real download and reload separately before handing it over.

For a collection linked to completed review folders and ZIPs, generate the [delivery index](../skills/motion-director/references/handoff.md#delivery-index). Run `node tests/inventory.cjs "$TOOLS" delivery` to check languages, filters, thumbnails, links and digest searches. 另取一份审片报告副本，把第 1 张 PNG 覆盖到第 2 张，检查生成命令能否报出被替换的帧号。保留原始报告。

### Feature films

Run from the checkout with [Studio](../skills/motion-director/references/studio.md#local-renderer) ready. Use a fresh path for the gallery. Reuse an existing `--renders` directory only when its receipts match. A change to a picture, font file, runtime or audio source needs a fresh render. The builder checks each source handoff and the full review samples before exposing the site. It writes a blank review form instead of copying private comments.

```sh
python3 tools/premiere.py --tools "$TOOLS" --renders work/cache --out work/festival
node tests/upwind.cjs
node tests/homeward.cjs work/festival/films "$TOOLS"
work/qa-env/bin/python tests/verify_premiere.py work/festival/films
node tests/screening.cjs work/festival "$TOOLS"
node "$SKILL/scripts/playback.cjs" --tools "$TOOLS" --out work/play-film.json work/festival/films/*/*/master.mp4
```

The [decoded checks](../tests/verify_premiere.py) require the optional study environment. At 30 fps they compare both formats' sound, measure the flag-to-boat match, check the growing ink and seal and read four waveform frames against 48 kHz audio. The [fish test](../tests/homeward.cjs) isolates moving silhouettes and checks for contact with registered title regions. Keep a full-speed viewing and listening pass separate.

For a same-shot type proof follow the [Upwind commands](../skills/motion-director/references/typography.md#compare-a-shot), then run `node tests/boards.cjs sail-proofs "$TOOLS"`. Try the frame selector, preview links and portrait layout. Probe the opening of the installed gallery with `node tests/typebook.cjs GALLERY_DIR "$TOOLS"`. This tests the included faces, script choices and missing characters, exercises catalogue controls with a stub clipboard, and compares a new local preview with the browser proof. It does not download external fonts.

### Reproduce the type catalogue

The [index](../skills/motion-director/assets/typebook/catalog.json) stores the pinned commit, original data hash, byte lengths and Git object IDs. Use a trusted checkout of [free-font](https://github.com/jaywcjlove/free-font) at that commit. Its Git tree must be available. Updating the index is a deliberate maintenance task. Confirm every bundled source, copyright, original license, name and coverage before updating editions.

```sh
COMMIT=c4e2d854cde9cc0fcf7a864bc594a4aecff3dc84
python3 tools/import_free_font.py "$FREE_FONT" --commit "$COMMIT" --out work/new-index
cmp work/new-index/catalog.json "$SKILL/assets/typebook/catalog.json"
cmp work/new-index/free-font-MIT.txt "$SKILL/assets/typebook/free-font-MIT.txt"
python3 "$SKILL/scripts/typebook.py" fetch ink-brush jin-regular jin-bold tan-medium \
  tektur space-regular space-bold public-regular public-black kode wen-kai marker \
  poster thorn pretesto --checkout "$FREE_FONT" --out work/originals
work/qa-env/bin/python -m pip install Brotli==1.2.1
work/qa-env/bin/python tools/verify_typebook.py --originals work/originals
```

FontTools 4.62.1 and Brotli 1.2.1 are the maintenance versions used to reproduce the WOFF2 files byte for byte. Ordinary bundled titles need neither package. See [Type in motion](../skills/motion-director/references/typography.md) for discovery, named trials and notices. The [MIT notice for the catalogue](../skills/motion-director/assets/typebook/free-font-MIT.txt) accompanies each generated gallery. Every included face also has its own [OFL](https://openfontlicense.org/open-font-license-official-text/) and copyright text.

### Release checklist

1. **来源 · Inputs** — Inspect the diff, licenses and credits. Exclude credentials, private paths, client material, caches, npm files outside the pinned manifests and intermediate renders. Review the [font notice](../examples/night-post/LETTERING-LICENSE.txt) for the original lettering example.
2. **安装 · Install** — Unpack the skill into a new skills folder. Use a separate film directory, clean dependency cache and new tools folder. Follow the [first film](../README.en.md#make-a-first-film) from there. Check discovery in the target Codex client separately.
3. **画面 · Picture** — Render both layouts. Check dimensions, decoded duration, first/middle/last frames of each shot, regular samples, consecutive cut frames, glyphs, data, foreground occlusion and safe edges at the intended size.
4. **声音 · Sound** — Check levels, missing or silent sections, clipping, entry and release of each cue. Listen to the entire master. [Playback](../skills/motion-director/references/studio.md#playback) records muted 1× browser counters. Inspect the actual target player separately.
5. **改稿 · Revisions** — Preserve the first version, reproduce a defect, repair the source and inspect the same frames. [Recheck](../skills/motion-director/references/review.md#recheck-a-revision) any required locks. Re-encoding can change pixels outside an edited range.
6. **交接 · Handoff** — Check the [manifest](../skills/motion-director/references/handoff.md), unzip to a new directory and open the preview. Rebuild with the intended runtime. For a [portable screening](../skills/motion-director/references/library.md#portable-screening), open the extracted index with the original directory unavailable. Keep publishing as a separate decision.

## Troubleshooting

| 症状 · Symptom | 第一步 · First check |
| --- | --- |
| 无法找到 Skill · Missing skill | Verify the directory contains `motion-director/SKILL.md` with its sibling folders. Avoid a second nested `motion-director`. Restart the client. |
| 安装失败 · Setup stops | Inspect `node --version` and the first npm error. Use a fresh tool directory. Offline setup requires a complete cache. The gallery remains available. |
| 浏览器找不到 · No browser | Point `HYPERFRAMES_BROWSER_PATH` to the executable. Run `doctor` again. For memory pressure try `render --workers 1`. |
| 黑屏或跳帧 · Blank or inconsistent | Inspect the first console error, missing assets and WebGL availability. Compare a direct seek and a backwards seek. See [Studio diagnostics](../skills/motion-director/references/studio.md#troubleshooting). |
| 字体、边界异常 · Type or framing | Check the resolved fonts, exact approved copy and each aspect's [reading windows](../skills/motion-director/references/visibility.md). Recompose the shot, render and inspect the master again. |
| 声音错位 · Timing | Check file start offsets, track trims and the project frame rate. Confirm the first and last sound in the actual MP4. See [sound](../skills/motion-director/references/sound.md). |
| 交接摘要不匹配 · Receipt mismatch | Keep the existing package. Verify versions, aspect, declared inputs, composition and review. Use the matching runtime or make a new render with a new receipt. |

## Sources and rights

项目用[本地锁文件](../skills/motion-director/assets/toolchain/package-lock.json)固定工具版本。安装后的第三方包与字体保留各自许可。工具生成的 JS 预览、分轨、嵌入字体、画面笔记和音视频文件均可能含可单独提取的内容。交付前检查每项用途和再分发权利。使用真实数字要保留来源、日期、单位和计算口径。

The original code and examples use the [project license](../LICENSE). Renderer dependencies are installed separately. Check their own terms before distributing an assembled composition. For a project delivery use the declared-input collector and inspect every listed file. User-provided media, score stems and typefaces require their own clearance.

Technical references include [HyperFrames](https://github.com/heygen-com/hyperframes), its [deterministic rendering notes](https://hyperframes.heygen.com/concepts/determinism) and the [FFmpeg filter manual](https://ffmpeg.org/ffmpeg-filters.html). The initial project also cited [Dominik Kundel](https://x.com/dkundel/status/2131522632688291959) and [slash1sol](https://x.com/slash1sol/status/2132187700958572639) as workflow references. These sources are separate from the original example artwork and audio.

## Package from Git

```sh
python3 tools/package_release.py --out work/distributions
```

在完整 Git 仓库内执行。命令只读取当前 `HEAD` 中的受追踪文件，不包含尚未提交的本地改动。新增文件类型、目录和二进制素材需要在代码审查时更新打包清单。生成的 `motion-director.zip` 解压后是一层 `motion-director/`，另一个 `motion-director-source.zip` 包含完整可编辑源码、示例和测试。先校验包，再复制到新目录。该脚本只生成本地文件，不创建标签或发布。

With a trusted, cleared [screening list](../skills/motion-director/references/library.md#screening-room), add `--collection films.json` for a third ZIP containing the viewing edition. Only add `--with-notes` to include approved public director's notes. The viewing ZIP is built from the packaged Skill and the selected local viewing copies. Extract it fully and open `motion-director-screening/index.html`.

打包后可直接打开输出目录的 `index.html` 或 `index.en.html`。两页可以离线使用，附有安装说明、按包展开的文件数与摘要。两种语言共用同一份 `build.json`。没有指定放映清单时，页面只列 Skill 和源码。

Open either index in the output folder to pick a ZIP. Keep the two HTML files next to `build.json`, `SHA256SUMS` and the archives. The pages use relative links and work without a server or JavaScript. The screening option appears only if a viewing ZIP was built.

要实际验证下载，在可信打包目录生成后运行下方测试，使用新的目标目录。测试关闭网页脚本，切换语言、展开摘要并实际保存各包，最后对保存的文件逐个计算 SHA-256。为副本留足空间。

Use a **new** destination for this browser test. It keeps the downloaded archives there so the result can be inspected. Only test your own output. The destination parent must already exist.

```sh
node tests/downloads.cjs "$TOOLS" work/distributions work/download-check
```

`build.json` records the source commit, byte sizes, member counts and archive hashes. Verify `SHA256SUMS` against a trusted copy. On macOS run `shasum -a 256 -c SHA256SUMS` inside the output directory. Rebuild from a reviewed commit and verify again after any changes. A digest can detect different bytes. It cannot establish authorship or permission.

## 在线放映室 · GitHub Pages

[中文放映室](https://shancun-c.github.io/motion-director/) · [English screening room](https://shancun-c.github.io/motion-director/?lang=en) · [原画质离线包](https://github.com/shancun-c/motion-director/releases/download/v0.2.0/motion-director-screening.zip)

选择影片后点播放。切换横竖版可保留播放位置。点导演手记会暂停在所选帧。链接可以直接分享，例如[《洄游》竖版](https://shancun-c.github.io/motion-director/#films/homeward/2)和[游墨试字](https://shancun-c.github.io/motion-director/#type/current/tall)。

网页提供 22 条影片和 16 条风格片头的高清 MP4，保留原画幅、分辨率、帧率和音轨。其中 17 条码率较高的影片还可切换至 540p 流畅版。首次选择会参考浏览器的省流量设置和页面资源的下载速度。观众可以手动切换，也可以分享指定清晰度的链接，如[流畅版](https://shancun-c.github.io/motion-director/?quality=lite)或[高清版](https://shancun-c.github.io/motion-director/?quality=hd)。切换清晰度会保留播放位置。

首页只请求海报、缩略图、页面代码与片名所需的字体子集。进入试字和风格预览后按需加载内置字体。影片旁的下载链接通往正式版。工作目录中的审片文件、批注工程及本机路径不随网页发布。

### Rebuild the screening room

Download the v0.2.0 offline ZIP above into `work/`. The [builder](../tools/build_pages.py) checks its SHA-256 and reads only the public programme and numbered media. For a new release, review the programme, checksum, credits and expected clip counts before updating the builder and tests. Use Python 3.12, FFmpeg with libx264, and ffprobe. The extra Python packages below are only for building the website.

```sh
python3.12 -m venv work/pages-env
work/pages-env/bin/python -m pip install fonttools==4.62.1 brotli==1.2.1 pillow==13.0.0
work/pages-env/bin/python tools/build_pages.py work/motion-director-screening.zip --out work/pages-site
node tests/screening.cjs work/pages-site "$TOOLS"
```

The builder writes a fresh directory and does not publish. The web edition uses H.264 with the MP4 index at the front, copied audio streams and smaller WebP stills. HD film cuts above 1.6 Mbps also get a separate 540p stream. Encoded bytes can vary between runs. Check frame counts, duration, dimensions and audio against the verified ZIP. The renamed, title-only WOFF2 subsets retain their font notices under `type/`. Use the original screening ZIP for evaluating the masters.

The [Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) is the root of `codex/screening-pages`. Publish only the site contents, including `.nojekyll`. Keep the player source and tests on `main`. A single-branch clone of `main` skips the video history. Check the [site and bandwidth limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) before adding more films.

To verify the live site, use the tools directory and browser from [Browser and picture tests](#browser-and-picture-tests). The test opens a fresh browser, checks requests before playback, plays a film, switches quality and orientation, follows a portrait deep link and tries a note and a type comparison. Passing a loopback HTTP URL also tests automatic quality selection and uninterrupted playback at 2 Mbps.

```sh
node tests/pages.cjs https://shancun-c.github.io/motion-director/ "$TOOLS"
```
