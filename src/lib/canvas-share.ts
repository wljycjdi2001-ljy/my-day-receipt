import type { ReceiptRecord } from "./types";

const WIDTH = 1080;
const HEIGHT = 1920;

/**
 * Deterministic word/character-aware line wrapper for Korean & English on HTML5 2D Canvas.
 * Avoids unpredictable CSS/Satori font mismatches across iOS Safari and Android Chrome.
 */
function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  const lines: string[] = [];
  let current = "";

  // Split by spaces first; if a token exceeds maxWidth (long Korean phrase), break by character.
  const tokens = clean.split(" ");
  for (const token of tokens) {
    const candidate = current ? `${current} ${token}` : token;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else if (!current) {
      let chunk = "";
      for (const ch of token) {
        if (ctx.measureText(chunk + ch).width <= maxWidth) {
          chunk += ch;
        } else {
          lines.push(chunk);
          chunk = ch;
          if (lines.length >= maxLines) return lines;
        }
      }
      current = chunk;
    } else {
      lines.push(current);
      if (lines.length >= maxLines) return lines;
      current = token;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawSerratedEdge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  teethCount: number,
  toothHeight: number,
  direction: "up" | "down",
  moveToStart: boolean
) {
  const step = width / teethCount;
  if (moveToStart) {
    ctx.moveTo(x, y);
  } else {
    ctx.lineTo(x, y);
  }
  for (let i = 0; i < teethCount; i++) {
    const midX = x + i * step + step / 2;
    const endX = x + (i + 1) * step;
    const tipY = direction === "up" ? y - toothHeight : y + toothHeight;
    ctx.lineTo(midX, tipY);
    ctx.lineTo(endX, y);
  }
}

function drawBarcode(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  seed: number,
  color: string
) {
  ctx.fillStyle = color;
  let cursor = x;
  let n = seed + 37;
  while (cursor < x + width - 6) {
    n = (n * 1103515245 + 12345) & 0x7fffffff;
    const barW = 2 + (n % 5);
    const gapW = 3 + ((n >> 3) % 5);
    if (cursor + barW <= x + width) {
      ctx.fillRect(cursor, y, barW, height);
    }
    cursor += barW + gapW;
  }
}

/**
 * Renders a pixel-perfect 9:16 (1080x1920) Instagram Story PNG card using HTML5 2D Canvas.
 */
export async function renderInstagramStoryCard(
  receipt: ReceiptRecord,
  options?: { holoSkin?: boolean }
): Promise<Blob> {
  if (typeof document !== "undefined" && document.fonts) {
    try {
      await Promise.all([
        document.fonts.load('500 32px "Noto Sans KR"'),
        document.fonts.load('500 28px "IBM Plex Mono"'),
        document.fonts.ready,
      ]);
    } catch {
      // Proceed cleanly with system fallback
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  const isHolo = receipt.kind === "special_holo" || Boolean(options?.holoSkin);

  // 1. Aesthetic 9:16 Studio Background
  const bg = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  if (isHolo) {
    bg.addColorStop(0, "#151226");
    bg.addColorStop(0.5, "#221A35");
    bg.addColorStop(1, "#12101B");
  } else {
    bg.addColorStop(0, "#171513");
    bg.addColorStop(0.55, "#211D19");
    bg.addColorStop(1, "#11100F");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Subtle ambient glow
  const glow = ctx.createRadialGradient(WIDTH * 0.5, HEIGHT * 0.35, 60, WIDTH * 0.5, HEIGHT * 0.42, 680);
  if (isHolo) {
    glow.addColorStop(0, "rgba(182, 146, 255, 0.24)");
    glow.addColorStop(0.5, "rgba(244, 184, 152, 0.12)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  } else {
    glow.addColorStop(0, "rgba(218, 174, 126, 0.15)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  }
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Top subtle label
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(244, 239, 230, 0.56)";
  ctx.font = '500 24px "IBM Plex Mono", monospace';
  ctx.fillText("HARU  ·  [FIRST TAKE]  ·  SEONGSU STUDIO", WIDTH / 2, 152);

  // 2. Thermal Receipt Paper Card
  const cardW = 820;
  const cardX = (WIDTH - cardW) / 2;
  const cardY = 235;
  const cardH = 1360;

  ctx.save();
  ctx.shadowColor = isHolo ? "rgba(176, 138, 255, 0.28)" : "rgba(0, 0, 0, 0.52)";
  ctx.shadowBlur = 64;
  ctx.shadowOffsetY = 28;

  ctx.beginPath();
  drawSerratedEdge(ctx, cardX, cardY, cardW, 32, 16, "up", true);
  ctx.lineTo(cardX + cardW, cardY + cardH);
  drawSerratedEdge(ctx, cardX + cardW, cardY + cardH, -cardW, 32, 16, "down", false);
  ctx.closePath();

  if (isHolo) {
    const paperGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
    paperGrad.addColorStop(0, "#FAF6FF");
    paperGrad.addColorStop(0.45, "#F5F0FA");
    paperGrad.addColorStop(0.75, "#FDF3EE");
    paperGrad.addColorStop(1, "#EEF3FD");
    ctx.fillStyle = paperGrad;
  } else {
    ctx.fillStyle = "#FAF7F2";
  }
  ctx.fill();
  ctx.restore();

  const inkDark = "#171615";
  const inkMuted = "#6F6A62";
  const padX = cardX + 68;
  const innerW = cardW - 136;

  // Header
  ctx.textAlign = "center";
  ctx.fillStyle = inkDark;
  ctx.font = '700 40px "IBM Plex Mono", "Noto Sans KR", monospace';
  ctx.fillText("MY DAY RECEIPT", WIDTH / 2, cardY + 116);

  ctx.fillStyle = inkMuted;
  ctx.font = '500 24px "IBM Plex Mono", "Noto Sans KR", monospace';
  const serial = String(receipt.serialNo).padStart(3, "0");
  ctx.fillText(
    `NO.${serial}   ·   ${receipt.timeLabel}`,
    WIDTH / 2,
    cardY + 166
  );
  ctx.fillText(
    `${receipt.locationTag}   /   ${receipt.moodTag}`,
    WIDTH / 2,
    cardY + 206
  );

  // Dashed divider helper
  const drawDashedLine = (y: number) => {
    ctx.save();
    ctx.strokeStyle = "#C9BFA9";
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(padX + innerW, y);
    ctx.stroke();
    ctx.restore();
  };

  drawDashedLine(cardY + 252);

  // 3. Hard-constrained 2-3 Receipt Items
  let cursorY = cardY + 324;
  receipt.items.slice(0, 3).forEach((item) => {
    ctx.textAlign = "left";
    ctx.fillStyle = inkDark;
    ctx.font = '500 30px "Noto Sans KR", "IBM Plex Mono", sans-serif';
    ctx.fillText(item.label.slice(0, 26), padX, cursorY);

    ctx.textAlign = "right";
    ctx.fillStyle = isHolo ? "#6C4BC4" : "#8F5632";
    ctx.font = '600 28px "IBM Plex Mono", monospace';
    ctx.fillText(item.qty.slice(0, 12), padX + innerW, cursorY);

    cursorY += 74;
  });

  drawDashedLine(cursorY + 18);

  // 4. HARU's Handwritten-style Note
  cursorY += 86;
  ctx.textAlign = "left";
  ctx.fillStyle = isHolo ? "#6C4BC4" : "#9E5E36";
  ctx.font = '600 24px "IBM Plex Mono", monospace';
  ctx.fillText(
    isHolo ? "FROM HARU  ·  HOLOGRAM EDITION" : "FROM HARU'S NOTE",
    padX,
    cursorY
  );

  cursorY += 62;
  ctx.fillStyle = inkDark;
  ctx.font = '500 34px "Gowun Dodum", "Noto Sans KR", sans-serif';
  const noteLines = wrapCanvasText(ctx, `"${receipt.haruNote}"`, innerW, 6);
  noteLines.forEach((line) => {
    ctx.fillText(line, padX, cursorY);
    cursorY += 56;
  });

  // Optional user 1-line memo
  if (receipt.userNote) {
    cursorY += 20;
    ctx.fillStyle = inkMuted;
    ctx.font = '400 25px "Noto Sans KR", sans-serif';
    const memoLines = wrapCanvasText(ctx, `MY MEMO: ${receipt.userNote}`, innerW, 2);
    memoLines.forEach((line) => {
      ctx.fillText(line, padX, cursorY);
      cursorY += 40;
    });
  }

  // Footer barcode
  const footerY = cardY + cardH - 220;
  drawDashedLine(footerY);
  drawBarcode(ctx, padX + 40, footerY + 46, innerW - 80, 88, receipt.serialNo * 13, inkDark);

  ctx.textAlign = "center";
  ctx.fillStyle = inkMuted;
  ctx.font = '500 22px "IBM Plex Mono", monospace';
  ctx.fillText(
    isHolo ? "VERIFIED WITH HARU  ·  [FIRST TAKE] SPECIAL" : "KEPT IN SHOEBOX  ·  WITH HARU",
    WIDTH / 2,
    footerY + 178
  );

  // 5. Subtle Organic Viral Watermark on Story Canvas Bottom
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(250, 247, 242, 0.72)";
  ctx.font = '500 26px "IBM Plex Mono", monospace';
  ctx.fillText("printed with HARU  ·  mydayreceipt", WIDTH / 2, HEIGHT - 135);

  ctx.fillStyle = "rgba(250, 247, 242, 0.42)";
  ctx.font = '400 22px "Noto Sans KR", sans-serif';
  ctx.fillText(
    receipt.locale === "ko"
      ? "오늘의 사진 한 장, HARU의 영수증으로 남겨보세요"
      : "Turn one daily photo into a memory receipt with HARU",
    WIDTH / 2,
    HEIGHT - 90
  );

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Failed to encode PNG blob"));
      },
      "image/png",
      0.95
    );
  });
}
