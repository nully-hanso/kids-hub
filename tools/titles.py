"""부모 손글씨(타이틀s.png)에서 이름 여섯 개를 오려 획(이어진 덩어리)별 벡터로 만든다.
결과: titles.js  (window.TITLES = { id: { w, h, strokes: [{ d, x, y, w, h, dir }] } })
- 획 순서: 글자(세로 틈으로 나눔) → 위에서 아래 → 왼쪽에서 오른쪽 (한글 쓰는 순서에 가깝게)
- dir: 획이 지나가는 쪽. 'x' 가로로 쓰임, 'y' 세로로 쓰임
실행: python3 -I tools/titles.py 타이틀s.png
"""
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

IDS = ["teumteum", "globe", "chess", "youtube", "morning", "maze"]  # 이미지 위에서부터
NAMES = ["틈틈의 세계", "곧곳의 역사", "신중한 체스", "영+튜브", "아침 극장", "선택해 미로"]
SCALE = 0.5  # 4000px 원본을 반으로: 화면엔 충분하고 경로가 가벼움


def bands(mask, axis, gap):
    """잉크가 있는 구간들 [(start, end)] (gap보다 짧은 빈칸은 이어 붙임)"""
    on = mask.any(axis=axis)
    out, s, last = [], None, -10**9
    for i, v in enumerate(on):
        if v:
            if s is None:
                s = i
            elif i - last > gap:
                out.append((s, last + 1)); s = i
            last = i
    if s is not None:
        out.append((s, last + 1))
    return out


def label(mask):
    """이어진 잉크 덩어리 번호 매기기(8방향). scipy 없이 줄 단위 BFS"""
    h, w = mask.shape
    lab = np.zeros((h, w), np.int32)
    n = 0
    ys, xs = np.nonzero(mask)
    for y0, x0 in zip(ys, xs):
        if lab[y0, x0]:
            continue
        n += 1
        stack = [(y0, x0)]
        lab[y0, x0] = n
        while stack:
            y, x = stack.pop()
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < h and 0 <= xx < w and mask[yy, xx] and not lab[yy, xx]:
                        lab[yy, xx] = n
                        stack.append((yy, xx))
    return lab, n


def trace(comp):
    """덩어리 하나 → potrace 경로(픽셀 좌표). 원점 왼쪽 위"""
    h, w = comp.shape
    with tempfile.TemporaryDirectory() as td:
        pbm = Path(td) / "c.pbm"
        Image.fromarray(np.where(comp, 0, 255).astype(np.uint8)).convert("1").save(pbm)
        svg = subprocess.run(["potrace", "-s", "--flat", "-u", "1", "-a", "1.1", "-O", "0.4", "-o", "-", str(pbm)],
                             capture_output=True, text=True, check=True).stdout
    ds = re.findall(r'<path d="([^"]+)"', svg)
    # potrace는 아래쪽이 원점(뒤집힘): transform="translate(0,h) scale(1,-1)" 를 경로에 직접 적용
    def flip(d):
        nums = iter(re.findall(r"[-\d.]+|[a-zA-Z]", d))
        out, cmd, relative, idx = [], None, False, 0
        for tok in nums:
            if tok.isalpha():
                cmd = tok; out.append(tok); idx = 0; continue
            v = float(tok)
            if idx % 2 == 1:  # y
                v = -v if cmd.islower() else h - v
            out.append(f"{v:.1f}".rstrip("0").rstrip("."))
            idx += 1
        return " ".join(out).replace(" -", "-")
    return " ".join(flip(d) for d in ds)


def main(src):
    img = Image.open(src).convert("RGBA")
    img = img.resize((int(img.width * SCALE), int(img.height * SCALE)), Image.LANCZOS)
    a = np.array(img)
    ink = (a[..., 3] > 128) & (a[..., :3].mean(axis=2) < 140)  # 바탕이 투명: 불투명하고 어두운 곳이 잉크
    rows = [b for b in bands(ink, 1, 40) if b[1] - b[0] > 30]
    assert len(rows) == len(IDS), f"줄을 {len(rows)}개 찾음 (6개여야 함): {rows}"
    titles = {}
    for wid, name, (y0, y1) in zip(IDS, NAMES, rows):
        cols = bands(ink[y0:y1], 0, 60)
        x0, x1 = cols[0][0], cols[-1][1]
        P = 6
        word = ink[max(0, y0 - P):y1 + P, max(0, x0 - P):x1 + P]
        H, W = word.shape
        lab, n = label(word)
        n_syl = len(name.replace(" ", ""))  # 글자들이 거의 같은 폭: 폭을 글자 수로 나눠 어느 글자 획인지 정함
        strokes = []
        for k in range(1, n + 1):
            m = lab == k
            if m.sum() < 25:  # 먼지
                continue
            yy, xx = np.nonzero(m)
            bx, by, bw, bh = xx.min(), yy.min(), xx.max() - xx.min() + 1, yy.max() - yy.min() + 1
            cx = (xx.min() + xx.max()) / 2
            si = min(n_syl - 1, int(cx / W * n_syl))
            strokes.append(dict(si=si, top=by, left=bx, x=int(bx), y=int(by), w=int(bw), h=int(bh),
                                dir="x" if bw >= bh * 1.2 else "y", d=trace(m)))
        # 글자 묶기: 가로로 많이 겹치는 획끼리 한 글자(폭이 제각각인 손글씨라 등분보다 정확)
        groups = []
        for st in sorted(strokes, key=lambda q: q["left"]):
            a0, a1 = st["x"], st["x"] + st["w"]
            g = groups[-1] if groups else None
            if g and min(a1, g[1]) - max(a0, g[0]) > 0.3 * min(st["w"], g[1] - g[0]):
                g[0], g[1] = min(g[0], a0), max(g[1], a1); g[2].append(st)
            else:
                groups.append([a0, a1, [st]])
        for gi, g in enumerate(groups):
            for st in g[2]:
                st["si"] = gi
        strokes.sort(key=lambda s: (s["si"], s["top"] // 12, s["left"]))
        titles[wid] = dict(name=name, w=W, h=H,
                           strokes=[{k: s[k] for k in ("d", "x", "y", "w", "h", "dir")} for s in strokes])
        print(f"{wid}: {W}x{H}, 획 {len(strokes)}개, 글자 {n_syl}개")
    import json
    out = Path(__file__).resolve().parent.parent / "titles.js"
    out.write_text("// tools/titles.py 가 만듦 (부모 손글씨). 손으로 고치지 말 것\nwindow.TITLES = "
                   + json.dumps(titles, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
    print(out, out.stat().st_size, "bytes")


if __name__ == "__main__":
    main(sys.argv[1])
