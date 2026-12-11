import fs from "node:fs";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const envText = fs.readFileSync(envPath, "utf8");
  for (const line of envText.split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && m[2].trim()) process.env[m[1]] = m[2].trim();
  }
}

function pcmToWav(
  pcm: Buffer,
  sampleRate = 24000,
  channels = 1,
  bitsPerSample = 16
): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = sampleRate * channels * (bitsPerSample / 8);
  const blockAlign = channels * (bitsPerSample / 8);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

async function main() {
  loadEnvLocal();
  if (!process.env.GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY missing in .env.local");
    process.exit(1);
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const outDir = path.join(process.cwd(), "public", "poc-voices");
  fs.mkdirSync(outDir, { recursive: true });

  const sampleLine =
    "22세 쿨하고 따뜻한 여성 인디 싱어송라이터가 친한 친구에게 새벽 작업실에서 편하게 반말로 말하듯, 아나운서 톤 없이 자연스럽게 말해줘: 컵에 얼음 다 녹은 거 보니까 한 시간은 넘게 붙잡고 있었네. 나도 방금 2절 겨우 넘겼어. 오늘은 진짜 노트북 닫고 쉬어.";

  for (const voiceName of ["Leda", "Aoede", "Zephyr"]) {
    const t0 = Date.now();
    try {
      const res = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: sampleLine,
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const part = res.candidates?.[0]?.content?.parts?.[0];
      const data = part?.inlineData?.data;
      const mime = part?.inlineData?.mimeType;
      if (!data) throw new Error("No inline audio data");
      const raw = Buffer.from(data, "base64");
      const wav = mime?.includes("wav") ? raw : pcmToWav(raw, 24000);
      const outFile = path.join(outDir, `haru-${voiceName.toLowerCase()}.wav`);
      fs.writeFileSync(outFile, wav);
      console.log(
        `OK ${voiceName}: ${Date.now() - t0}ms | mime=${mime} | bytes=${wav.length} | file=${outFile}`
      );
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(`ERR ${voiceName}: ${Date.now() - t0}ms |`, msg);
    }
  }
}

main();
