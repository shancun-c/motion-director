# Editable delivery · 可编辑工程交付

Use a trusted project. Keep the last usable export. Collect the smallest delivery that lets the recipient do the work they requested. A viewing copy often needs only the approved MP4 and any requested subtitle tracks. Send editable sources only to recipients authorized to use them.

从制作目录运行，`SKILL` 指向安装后的 Motion Director。第一个命令只列出工程引用的文件、字节数与素材署名。第二个命令生成可编辑工程包。第三个命令在不解压、不运行工程代码的情况下逐项核对文件。

```sh
python3 "$SKILL/scripts/handoff.py" list island
python3 "$SKILL/scripts/handoff.py" pack island --out island-source.zip
python3 "$SKILL/scripts/handoff.py" check island-source.zip
```

Every package has `README.md`, `source/`, a file manifest and a license for the Motion Director code. A Studio package also has `preview/preview.html` with the assembled scripts and sound. Extract the whole ZIP first. A [Space](space.md) package contains the editable sculpture and frame plan, with instructions to render a still or a film. To make changes, edit `source/` and rebuild with a compatible Skill. The recipient still needs the [render tools](studio.md#local-renderer) for a new Studio MP4.

**带外部素材的工程**　先检查 `list`。有权一并交接图片、视频、字体或音轨原件时用 `--include-media`。即使时间轴只取了 2 秒，交接包也会包含整份原件。原始文件可能含定位、备注、未采用镜头等内容。授权只及成片时，单独交付成片。字幕、JS 模块、文案、审片页、笔记和预览也可能带有私有信息。检查完成前不要外发。

```sh
python3 "$SKILL/scripts/handoff.py" pack island --include-media --out island-with-inputs.zip
```

[Local type](studio.md#local-type) goes into both the editable project and its preview. A project using only unchanged [built-in faces](typography.md) with the exact supplied notices needs no extra media flag. Custom fonts, new subsets, external catalogue proofs and source media still require the explicit media option. Inspect the files before including them. Confirm font embedding and file redistribution terms separately. A font notice in the manifest records the supplied text and cannot grant permission. For restricted type deliver only a cleared master or use an authorized alternative, then recheck the layout.

[镜头表工程](sequence.md)会带上 `source/edit.json` 和两个画幅用到的全部原件。修改镜头表后重新生成新工程，另行合并手改的画面和配乐。The source package keeps the recipe and both full takes, including the alternate orientation. Keep private or uncleared material outside even the unused tail of each clip.

## Include a reviewed export

Including a master requires ffprobe. The collector checks the copied MP4 for a video stream and compares the review page’s embedded report with `report.json`. New Studio receipts also pin the page bytes. Older receipts still work. Keep `notes.md` editable for the reviewer.

For a new Studio export use `--render` with the **same source, orientation, dimensions and tools**. The render writes `receipt.json` after technical checks. A handoff rebuilds the preview from a copy of the declared sources and compares its file digests with the receipt. It also checks the saved composition, layout, master, JSON report and sampled PNGs. Changed inputs, a newer runtime and different encoder versions can cause real differences. Keep the original files or make a new render and review it.

```sh
python3 "$SKILL/scripts/studio.py" render island --tools "$TOOLS" --portrait --out cut-v1
python3 "$SKILL/scripts/handoff.py" pack island --portrait --render cut-v1 --out island-cut-v1.zip
```

For an independent [review](review.md) with `--evidence`, a Space master or an older export, the following pair checks the MP4 against the report fingerprint. It also checks dimensions, rate, frame count, audio policy, shot assignments and the requested first, middle and last samples. Confirm the source revision separately. Without an original receipt the tool has no proof of the renderer inputs or original stills.

```sh
python3 "$SKILL/scripts/handoff.py" pack sculpture --master solar-loom.mp4 \
  --review screening --out sculpture-reviewed.zip
```

`--render` and `--master … --review …` both include `master.mp4` and the review desk, report, notes and referenced PNGs. Full-resolution stills can dominate the archive size. Keep warnings visible and add your disposition to the review notes. A technical pass leaves editorial acceptance open. Silent, reduced or differently framed drafts require their own plan and evidence.

## Check and reopen

Archive checks also reject file/directory conflicts and differently spelled directory aliases (case-folded, NFC-normalized), even when all member hashes match. Use consistent names for shared directories.

`check` reads the ZIP as streams, compares the exact file set, sizes and SHA-256 digests and reports the hash of the whole archive. Compare that hash with one obtained from the sender over a trusted channel. Anyone who can replace the archive could also replace the internal manifest. Use trusted files and check available space. The output filesystem must support hard links for no-overwrite publication.

The collector includes only the resolved project files, newly assembled preview and any requested review. It does not walk unrelated source directories, execute project JavaScript, redistribute npm packages, or include the GSAP vendor file. A preview includes the project's own executable code. Review it before opening.

最后把 ZIP 解压到新目录，打开预览并回跳镜头。检查字幕和音频原件能否重新载入。交付级复现应当重新渲染，核对同一组镜头与声音落点。记录操作系统、字体、浏览器、工具版本以及差异。ZIP 校验只能说明收到了对应文件。

## Delivery index

将[放映清单](library.md#screening-room)和交付文件一起检查。命令会重新解码每个 MP4，逐帧计算 RGB24 摘要，读取第一条音轨的时间戳和浮点采样。已有审片报告时，逐张对照原尺寸 PNG。用 `--complete` 要求清单的每个版本都有 `review` 和 `source` 两个链接。若只想核对已有链接，省略它。一般需要比普通的清单打包更长的时间。

```sh
python3 "$SKILL/scripts/inventory.py" films.json --out delivery --complete
```

打开 `delivery/index.html`，切换语言、按片名或 SHA-256 搜索、筛选带提示的版本。点击提示可前往第一张匹配的诊断帧。缩略图选最接近第一条导演手记的静帧，没有手记时取靠近中点的静帧。`inventory.json` 保留原始数值。目录链接指向本地成片和工程，请连同原目录保存。分享给外部观众请另做[便携放映版](library.md#portable-screening)。

Use the same JSON file that feeds the gallery. An ordinary run checks all linked MP4s and any listed reports and ZIPs. Use `--complete` to require both attachments per version. Open a fresh output directory for every pass. A missing file, mismatched sample or broken archive stops delivery before a new index is published locally. This can take minutes for a full collection.

- Every MP4 needs one native, square-pixel, constant-rate picture stream. The index records the actual movie digest, a digest of its ordered RGB24 frame hashes, and timing and float PCM fingerprints for the first audio stream if present. Extra tracks are counted. Loudness and peak readings come from the corresponding report.
- A `review` link must point to the `index.html` produced by `review.py --evidence`. The embedded measurements must match `report.json`. The review fingerprint and dimensions must match the movie. Every numbered PNG must match its own frame in decoded RGB24. Use the same FFmpeg build and colour pipeline as the original review. Keep each report in a dedicated directory.
- A `source` link must point to an editable handoff ZIP. Every member is checked. Its export plan must match the film format. If a review is linked, sampled shot identifiers and expectations must also agree. A linked Studio `preview.html` is checked against the packaged preview files when available. An archived master must have the same SHA-256. If the ZIP contains a render receipt, the master, review, PNGs and recorded page inside the ZIP are checked against it.
- A source-only ZIP can match the timing and layout of a film without having rendered that film. A checksum shows file identity. It does not establish the author, rights or editorial approval. Inspect and listen separately. Treat the index as a private linked record and regenerate after replacing a file.
