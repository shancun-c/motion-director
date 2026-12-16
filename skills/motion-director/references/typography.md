# Type in motion · 把字放回镜头

先找一个能解释字形的细节。旗上的“逐”可以沿着三角帆切角，波形旁跳动的读数需要稳定的数字宽度，月光中的细横要在暗部看得清。片名、说明和读数分别承担什么任务，决定它们的字重、宽度和间距。用户已确认的题字、品牌字体和字幕规范优先。

1. **定格。** 用实际片名、大小写、单位和最长数字。固定镜头、文案与时钟。先比两三款，在缩略图和交付尺寸看主次、字腔、重心、行距、裁边和负形。
2. **播放。** 查第一个可读帧、最强折痕或遮挡、最终停留。数清留给观众的阅读帧数。在竖版重新取景。直接绘制的字、形状题字、纹理与遮罩要看像素。
3. **说明。** 给同帧对照和推荐理由。指出哪一笔与主体同形，哪个数字跳动或哪一处笔画相碰。分开说明程序的缺字检查、本人看到的画面和仍待观众确认的偏好。

## New titles

Use `SKILL` and a fresh work directory as in [Studio](studio.md). The ordinary path is offline and needs only Python and a browser.

```sh
python3 "$SKILL/scripts/gallery.py" --out gallery
python3 "$SKILL/scripts/typebook.py" pairs
python3 "$SKILL/scripts/studio.py" new pool --style current --title 洄游 --subtitle HOMEWARD
python3 "$SKILL/scripts/studio.py" preview pool --out pool-preview
```

Open `gallery/index.html` and choose **试字 / Type**. Scrub to a frame, switch the pairing or only one line, and compare with the system fonts. Choose **分屏对照 / Split view** to drag a divider across your own title. Both layers follow the same frame. Use the transport to play, pause or step. With the slider focused, use the arrow keys to move the divider. The PNG and project command keep the selection on the right. For a direct link, append `#type/current/tall` or `#type/current/wide` to the gallery URL and substitute the style ID as needed.

Click the license beside the weight to read the notice. The tracking buttons adjust each line in steps of 0.010 em. Hold Shift for 0.001 em or click the value to restore the pairing’s spacing. The local index applies included faces at the current frame. Other entries offer a command that fetches one original **when executed**. The browser never installs fonts. Use **在这一帧试字** from a style study to keep the current frame, words and orientation.

| Style | Chinese title · Latin title | Chinese subtitle · Latin subtitle | What to inspect |
| --- | --- | --- | --- |
| `current` 游墨 | 漓雨手书 · PreTesto | 霞鹜文楷 · PreTesto | Keep ink texture clear of the tails. Two Han characters stack in portrait. Tracking changes their vertical separation around a fixed centre. |
| `resonance` 光弦 | 寒蝉锦书宋 Regular · PreTesto | 寒蝉无机体 · Space Grotesk Regular | Test hairlines against the brightest strand. |
| `alloy` 银盐 | 寒蝉无机体 · Space Grotesk Bold | 寒蝉无机体 · Space Grotesk Regular | Hold the name together. Give the dial its own scale. |
| `ledger` 财刊 | 寒蝉锦书宋 Bold · PreTesto | 寒蝉无机体 · Public Sans Regular | Check the masthead baseline against the ruled columns. |
| `press` 套印 | 无界黑 · Public Sans Black | 寒蝉无机体 · Space Grotesk Bold | Check counters and the second impression in capitals. |
| `nocturne` 夜幕 | 霞鹜文楷 · PreTesto | 寒蝉锦书宋 Regular · Public Sans Regular | Keep the small signature clear of the horizon. |
| `cutout` 剪纸 | 铁蒺藜体 · Public Sans Black | 霞鹜漫黑 · Space Grotesk Regular | Match angular letters to cut edges. Lighten the caption. |
| `phase` 相位 | 寒蝉无机体 · Tektur SemiCondensed | 寒蝉无机体 · Kode Mono | Keep consistent intervals between digits as the curves cross. |

The [pair definitions](../assets/typebook/pairs.json) specify IDs and tracking in em for each role. Studio uses `display` for the title and `sans` for the second line. Each role chooses its own branch. A character at or above U+2E80, including full-width punctuation, selects the Han branch for that entire field. This is a starting heuristic. Check mixed copy manually. `mono` is available to custom scenes. The full list is in `typebook.py pairs`.

- `--type-pair auto` follows the chosen style. If a bundled face lacks a required character, Studio warns and uses the scene's system stack for that entire role. The other line can keep its own face. System rendering varies between computers.
- `--type-pair system` uses the original system stacks. For a different direction try `--style current --type-pair ledger`. A named pair requires coverage of both roles.
- `--title-font thorn --subtitle-font public-black` overrides just those faces. Explicit choices require coverage. The base pair supplies the spacing. Check spacing optically after changing a face. `--portrait` builds the tall composition.
- `--title-tracking 0.003 --subtitle-tracking 0.077` sets independent spacing in em. Each option accepts −0.08 through 0.30, including zero. Use a line with text and a resolved face. The copied command includes any adjustments. Switching to a new pairing restores its defaults.
- Recheck `fonts[].required` after editing the copy. Keep the license files and hashes with the project. Use `s.lettering("display",{font:s.theme.display,weight:500})` with `s.text` in adaptable scenes. The helper supplies the chosen stack, weight and tracking. Existing scenes keep their own rendering unless explicitly changed. See [local font declarations](studio.md#local-type).

## Compare a shot

With the [local renderer](studio.md#local-renderer) ready, select exact frames. A single style can take multiple type pairs, including the system baseline.

```sh
python3 "$SKILL/scripts/boards.py" --styles current --title 洄游 --subtitle HOMEWARD \
  --type-pairs current ledger press system --frames 55 86 113 --tools "$TOOLS" --out proofs
```

For an existing trusted Studio film use the **font ID in its plan** followed by candidates. The following example runs in the source checkout. It tests a printed flag at full view, under a close lens and on the signature. Supply your own path and IDs when working from an installed skill.

```sh
python3 "$SKILL/scripts/boards.py" --projects examples/upwind \
  --replace-font thorn poster thorn marker jin-bold ink-brush tan-medium wen-kai jin-regular \
  --frames 11 104 397 --short-side 720 --tools "$TOOLS" --out sail-proofs
```

Open `sail-proofs/index.html`. Choose a frame or all frames. A still opens a seekable preview at that frame. Each `source/font-…` is a private, editable copy of the declared inputs, including media. Use adequate space and keep it local. The existing font ID stays stable so direct references such as `s.font("thorn")` still resolve. The file, notice, credit, digest and weight describe the candidate. Studio updates the weight in role settings when present. Custom code may hard-code a weight, family or literal artwork. Check that the intended pixels actually changed. The original project stays untouched. [Review the exported master](review.md) after choosing.

For a film with no existing font slot, prepare a plan fragment and the files. Merge `font-plan.json` into the original plan in an editable copy and reference the role or ID from the drawing.

```sh
python3 "$SKILL/scripts/typebook.py" prepare kode --role mono --text "00:03.33" --out timeface
```

## Find another face

Search the pinned [free-font index](https://github.com/jaywcjlove/free-font/blob/c4e2d854cde9cc0fcf7a864bc594a4aecff3dc84/scripts/data.json) by name, family, category, path or license label. The local snapshot contains 1,061 names for 1,050 distinct file contents. The [index license](../assets/typebook/free-font-MIT.txt) applies to the catalogue. Each font has its own terms. There are 302 entries without a license label in this snapshot. Verify the actual edition, authorship, embedding, modification and distribution rights before using a font.

```sh
python3 "$SKILL/scripts/typebook.py" list 宋体 --limit 12
python3 "$SKILL/scripts/typebook.py" list Kode --license OFL-1.1 --json
```

Eight renamed Chinese subsets include all 6,763 GB2312 ideographs plus Latin characters and selected punctuation. Seven Latin faces retain their original bytes. The [bundled editions](../assets/typebook/faces.json) carry per-face notices and the [SIL Open Font License](https://openfontlicense.org/open-font-license-official-text/). No global installation or scanning of font directories is needed.

For text outside a Chinese subset, fetch a reviewed original once and pass its directory. `fetch` retrieves explicit IDs only, checks file length, the pinned Git object and SHA-256, and saves the notices. Supply `--checkout PATH` to use a matching local free-font checkout instead of the network. New subsets, custom OpenType and catalogue proofs use the optional parser. Set up a project environment first.

```sh
python3 -m venv .type-env
. .type-env/bin/activate
python3 -m pip install -r "$SKILL/scripts/font-requirements.txt"
python3 "$SKILL/scripts/typebook.py" fetch marker --out fonts
python3 "$SKILL/scripts/studio.py" new island-tw --style cutout --title 風裡的島嶼 \
  --title-font marker --font-dir fonts
```

The new font is a renamed standalone subset for the chosen text. Missing characters in the full font stop the operation. Rebuild the subset if the copy changes. Vertical forms, contextual shaping, combining marks, variation sequences and emoji need specific proofs. A Unicode mapping alone cannot establish visual quality.

For a face outside the set, start from its exact catalogue name. Use **one** source option. `--file` and `--checkout` work locally. `--download` requests the selected file over HTTPS. An unmatched digest fails before previewing. Add `--notice FILE.txt` with the original license and credits. The following examples assume that the files and any necessary rights are already available.

```sh
python3 "$SKILL/scripts/typebook.py" proof "香萃潮汐宋W40" --file "香萃潮汐宋W40.ttf" \
  --style current --role display --title 洄游 --subtitle HOMEWARD --out tide
python3 "$SKILL/scripts/typebook.py" proof Iosevka-Regular --checkout "$FREE_FONT" \
  --index 0 --role sans --style phase --title 相位 --subtitle "IOSEVKA 02" --out pulse
```

Open `preview/preview.html` in the trial folder. `source/` is editable and `origin.json` records the source entry, original names, commit, original and written digests and collection index. The second role retains the scene pairing. A TTC requires a permitted, explicit zero-based member selection. The copied command suggests index 0. Check the family and subfamily before accepting it. Other TTF and OTF files are used whole. The browser, coverage or style may still rule out a listing. Embedded metadata may be incomplete. Check the actual license before [sharing any source or preview](handoff.md).
