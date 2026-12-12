import fs from "node:fs";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import { HARU_PERSONA } from "../src/lib/artists/haru";
import { pcmToWav } from "../src/lib/audio-wav";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && m[2].trim()) process.env[m[1]] = m[2].trim();
  }
}

async function synthAoede(ai: GoogleGenAI, text: string, outPath: string) {
  if (fs.existsSync(outPath)) {
    console.log(`SKIP (exists): ${outPath}`);
    return;
  }
  const t0 = Date.now();
  const stylePrefix =
    "22세 쿨하고 따뜻한 여성 인디 싱어송라이터가 친한 친구에게 새벽 작업실에서 편하게 반말로 말하듯, 아나운서 톤 없이 자연스럽게 말해줘: ";
  const res = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: `${stylePrefix}${text}`,
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: "Aoede" },
        },
      },
    },
  });
  const part = res.candidates?.[0]?.content?.parts?.[0];
  const data = part?.inlineData?.data;
  const mime = part?.inlineData?.mimeType || "";
  if (!data) throw new Error("No audio returned");
  const raw = Buffer.from(data, "base64");
  const wav = mime.includes("wav") ? raw : pcmToWav(raw, 24000);
  fs.writeFileSync(outPath, wav);
  console.log(`OK ${path.basename(outPath)}: ${Date.now() - t0}ms (${wav.length} bytes)`);
}

async function main() {
  loadEnvLocal();
  if (!process.env.GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY missing");
    process.exit(1);
  }
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const dir = path.join(process.cwd(), "public", "voices");
  fs.mkdirSync(dir, { recursive: true });

  const jobs = [
    {
      file: "drop-morning-ko.wav",
      text: HARU_PERSONA.drops[0].voiceScript.ko,
    },
    {
      file: "drop-afternoon-ko.wav",
      text: HARU_PERSONA.drops[1].voiceScript.ko,
    },
    {
      file: "drop-late-night-ko.wav",
      text: HARU_PERSONA.drops[2].voiceScript.ko,
    },
    {
      file: "sample-ticket-ko.wav",
      text: HARU_PERSONA.samples[1].haruNoteWithMemory.ko,
    },
    {
      file: "keepsake-ko.wav",
      text: HARU_PERSONA.keepsake.message.ko,
    },
  ];

  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i];
    const outPath = path.join(dir, job.file);
    if (fs.existsSync(outPath)) {
      console.log(`SKIP (exists): ${job.file}`);
      continue;
    }
    await synthAoede(ai, job.text, outPath);
    // Polite spacing to respect Gemini TTS free-tier RPM
    if (i < jobs.length - 1) {
      await new Promise((r) => setTimeout(r, 15000));
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
