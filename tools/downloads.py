"""Render two static entry points from the verified package records. No network or JS."""
import re
from string import Template


PACKAGES = {
    "motion-director.zip": (
        ("安装 Skill", "Install the skill"),
        ("解压后，把 <code>motion-director</code> 文件夹放进 <code>~/.codex/skills/</code>。"
         "如果自定义了 <code>CODEX_HOME</code>，请用它下面的 <code>skills/</code>。"
         "先备份同名目录。重启 Codex 后，试着输入“用 <code>$motion-director</code> 做一段四秒片头，先给我看两个方向”。",
         "Extract the ZIP. Place its <code>motion-director</code> folder under <code>~/.codex/skills/</code> "
         "or <code>$CODEX_HOME/skills/</code> if configured. Back up any existing copy first. Restart Codex "
         "and try “Use <code>$motion-director</code> for a four-second title. Show me two directions first.”"),
    ),
    "motion-director-source.zip": (
        ("修改工程", "Edit the examples"),
        ("包含 Skill、示例工程、双语说明和测试。解压后从 <code>README.md</code> 开始。"
         "影片需按各工程的说明重新生成。首次安装渲染工具需要联网。",
         "Includes the skill, examples, bilingual guides and tests. Start with <code>README.en.md</code>. "
         "Rebuild the films by following each example guide. Initial renderer setup needs a connection."),
    ),
    "motion-director-screening.zip": (
        ("离线观看", "Watch offline"),
        ("完整解压，打开 <code>motion-director-screening/index.html</code>。"
         "用浏览器播放成片，在同一帧试字、选动效、试听音色。请保留文件夹结构。仅供放映，编辑请用源码包。",
         "Extract the entire folder and open <code>motion-director-screening/index.html</code> in a browser. "
         "Watch the films, compare type at the same frame, try the motion library and audition sounds. Keep the folder intact. Use the source ZIP to edit."),
    ),
}


def pages(report, template):
    """Only internal package names, counts and hexadecimal digests enter the HTML."""
    commit = report["commit"]
    packages = report["packages"]
    if not re.fullmatch(r"[0-9a-f]{40}(?:[0-9a-f]{24})?", commit):
        raise ValueError("Invalid source commit")
    if len(packages) not in (2, 3) or [r["name"] for r in packages] != list(PACKAGES)[:len(packages)]:
        raise ValueError("Unexpected distribution set")
    for row in packages:
        if not re.fullmatch(r"[0-9a-f]{64}", row["sha256"]) or any(
                type(row[k]) is not int or row[k] < 1 for k in ("files", "bytes")):
            raise ValueError("Invalid distribution metadata")

    def article(index, row, en):
        name = row["name"]
        titles, descriptions = PACKAGES[name]
        size = row["bytes"]
        amount = f"{size/1048576:.2f} MiB" if size >= 1048576 else f"{size/1024:.1f} KiB"
        count = f'{row["files"]} files' if en else f'{row["files"]} 个文件'
        label = "Get ZIP" if en else "下载 ZIP"
        return f"""<article>
      <h2><span class="index">{index:02}</span>{titles[en]}</h2>
      <div>
        <p>{descriptions[en]}</p>
        <details><summary>{count} · {size:,} B · SHA-256</summary><code>{row["sha256"]}</code></details>
      </div>
      <div>
        <a class="download" download href="{name}" aria-label="{label} {name}">{label}<span>{amount}</span></a>
        <code class="filename">{name}</code>
      </div>
    </article>"""

    output = {}
    for en in (False, True):
        page = "index.en.html" if en else "index.html"
        output[page] = Template(template).substitute(
            lang="en" if en else "zh-Hans", title="Downloads" if en else "安装与下载",
            switch="中文" if en else "English", other_language="zh-Hans" if en else "en",
            other="index.html" if en else "index.en.html", revision=commit[:10], commit=commit,
            packages="\n    ".join(article(i, row, en) for i, row in enumerate(packages, 1)),
            verify="Check the files" if en else "核对文件",
            how=("Expand a file count to see its digest. On macOS, run this in the folder with all ZIPs and "
                 "the checksum file." if en else "展开文件数量可查看各包摘要。若要一次验证全部 ZIP，可在 macOS 终端进入存放所有包和校验清单的目录后执行下方命令。"),
            warning=("Use a trusted copy of the checksums. A match verifies the bytes only." if en else
                     "请用可信来源的校验清单。摘要相同仅能证明文件内容一致。"))
    return output
