import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SarvamAIClient } from 'sarvamai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiKey = process.env.SARVAM_API_KEY;

if (!apiKey) {
  console.error('SARVAM_API_KEY is missing in .env');
  process.exit(1);
}

const client = new SarvamAIClient({ apiSubscriptionKey: apiKey });
const sampleText = 'नमस्ते अम्मा! सुबह नाश्ते से पहले पीली गोली पानी के साथ लें।';

// 1. Text-to-Speech (bulbul:v4-flash) -> save MP3 file
const ttsRes = await client.textToSpeech.convert({
  text: sampleText,
  language_code: 'hi-IN',
  model: 'bulbul:v4-flash',
  speaker: 'kavya_hi_conversational',
  pace: 0.95,
  output_audio_codec: 'mp3',
  enable_preprocessing: true,
});

const audioBase64 = ttsRes.audios?.[0];
if (!audioBase64) {
  throw new Error('No audio returned by Sarvam TTS');
}

const outPath = path.join(__dirname, 'sarvam_test.mp3');
fs.writeFileSync(outPath, Buffer.from(audioBase64, 'base64'));
console.log('TTS request_id:', ttsRes.request_id);
console.log('Saved TTS audio:', outPath, `(${fs.statSync(outPath).size} bytes)`);

// 2. Speech-to-Text (saaras:v4) -> transcribe saved audio back to text
const sttRes = await client.speechToText.transcribe({
  file: fs.createReadStream(outPath),
  model: 'saaras:v4',
  mode: 'codemix',
  language_code: 'hi-IN',
});

console.log('STT language_code:', sttRes.language_code);
console.log('STT transcript:', sttRes.transcript);
