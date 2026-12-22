// 글자 위치 검사: 화면에 보이는 '상자 안 한 줄 글자'(버튼·칩·배지·동그라미 등)의 획 가운데가 상자 가운데에서 얼마나 떨어졌는지 잼.
// 쓰는 법(브라우저 콘솔): (await import('/kids-hub/tools/ink-check.js')).inkCheck()  → 1px 넘게 어긋난 것만 [이름, 글꼴, 어긋남px(−는 위로)]
// 글자 획 높이는 canvas measureText로, 줄 상자 위치는 Range로 재요. 첫 글자 줄만 봄.
export function inkCheck({ min = 1, all = false } = {}) {
  const ctx = document.createElement("canvas").getContext("2d"), out = [];
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || el.closest("svg")) continue;
    const texts = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim());
    if (!texts.length) continue;
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    // '상자'인지: 누르는 것이거나, 면·테두리가 보이거나, 높이가 글자 한 줄보다 확 큰 것
    const pressable = el.closest("button,a,[role=button],[role=tab],label,summary");
    const boxed = pressable || cs.backgroundColor !== "rgba(0, 0, 0, 0)" || parseFloat(cs.borderTopWidth) > 0 || /inset/.test(cs.boxShadow);
    if (!boxed) continue;
    const r = document.createRange(); r.selectNodeContents(texts[0]);
    const lines = [...r.getClientRects()].filter(x => x.height);
    if (!lines.length || new Set(lines.map(l => Math.round(l.top))).size > 1) continue; // 한 줄만
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const m = ctx.measureText(texts[0].textContent.trim());
    const fAsc = m.fontBoundingBoxAscent, fDesc = m.fontBoundingBoxDescent;
    const line = lines[0], base = line.top + (line.height - fAsc - fDesc) / 2 + fAsc; // 기준선
    const ink = base + (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2;
    const tgt = pressable && pressable !== el ? pressable.getBoundingClientRect() : box;
    if (tgt.height > line.height * 3) continue; // 그림 있는 타일처럼 글자가 일부러 아래·위에 놓인 큰 상자는 빼고
    const off = +(ink - (tgt.top + tgt.height / 2)).toFixed(1);
    if (all || Math.abs(off) > min) out.push([texts[0].textContent.trim().slice(0, 16), cs.fontFamily.split(",")[0], off, Math.round(tgt.height)]);
  }
  return out;
}
