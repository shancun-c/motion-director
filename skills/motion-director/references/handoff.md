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

[Local type](studio.md#local-type) goes into both the editable project and its preview. Confirm font embedding and file redistribution terms separately. A font notice in the manifest records the supplied text and cannot grant permission. For restricted type deliver only a cleared master or use an authorized alternative, then recheck the layout.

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

`check` reads the ZIP as streams, compares the exact file set, sizes and SHA-256 digests and reports the hash of the whole archive. Compare that hash with one obtained from the sender over a trusted channel. Anyone who can replace the archive could also replace the internal manifest. Use trusted files and check available space. The output filesystem must support hard links for no-overwrite publication.

The collector includes only the resolved project files, newly assembled preview and any requested review. It does not walk unrelated source directories, execute project JavaScript, redistribute npm packages, or include the GSAP vendor file. A preview includes the project's own executable code. Review it before opening.

最后把 ZIP 解压到新目录，打开预览并回跳镜头。检查字幕和音频原件能否重新载入。交付级复现应当重新渲染，核对同一组镜头与声音落点。记录操作系统、字体、浏览器、工具版本以及差异。ZIP 校验只能说明收到了对应文件。
