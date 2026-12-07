import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT_DIR, 'public/assets/audio');
const ENV_PATH = path.join(ROOT_DIR, '.env');

async function loadApiKey() {
  if (process.env.ELEVENLABS_API_KEY) {
    return process.env.ELEVENLABS_API_KEY.trim();
  }
  try {
    const raw = await fs.readFile(ENV_PATH, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^\s*ELEVENLABS_API_KEY\s*=\s*(.+?)\s*$/);
      if (m) return m[1].replace(/^['"]|['"]$/g, '');
    }
  } catch {
    // ignore missing .env
  }
  return '';
}

const SFX_LIST = [
  {
    file: 'meow.mp3',
    duration_seconds: 0.9,
    prompt_influence: 0.45,
    text: 'Cute soft affectionate small white cat meow, gentle cozy tone, clean dry recording'
  },
  {
    file: 'meow-reply.mp3',
    duration_seconds: 1.0,
    prompt_influence: 0.45,
    text: 'Friendly playful cat trilling purr-meow reply, cozy warm tone, clean recording'
  },
  {
    file: 'paw-step.mp3',
    duration_seconds: 0.5,
    prompt_influence: 0.55,
    text: 'Very soft quiet cat paw footstep tap on damp stone tile, subtle gentle pat'
  },
  {
    file: 'hop.mp3',
    duration_seconds: 0.6,
    prompt_influence: 0.5,
    text: 'Light playful tiny cat jump whoosh with soft cushioned paw bounce, cozy game sound effect'
  },
  {
    file: 'munch.mp3',
    duration_seconds: 1.2,
    prompt_influence: 0.5,
    text: 'Cute small cat crunching dry kibble from a ceramic bowl, soft gentle munching'
  },
  {
    file: 'zoomies.mp3',
    duration_seconds: 1.5,
    prompt_influence: 0.45,
    text: 'Playful sparkling retro early-2000s Japanese video game power-up twinkle arpeggio whoosh'
  },
  {
    file: 'taiyaki-chime.mp3',
    duration_seconds: 1.2,
    prompt_influence: 0.45,
    text: 'Warm nostalgic early-2000s Japanese PS2 adventure game item collected chime, dreamy celesta bells'
  },
  {
    file: 'vending-clunk.mp3',
    duration_seconds: 1.3,
    prompt_influence: 0.55,
    text: 'Authentic Japanese drink vending machine mechanical metallic clunk and aluminum can tumbling into pickup chute'
  },
  {
    file: 'yarn-boing.mp3',
    duration_seconds: 0.6,
    prompt_influence: 0.5,
    text: 'Soft playful muffled yarn ball bounce tap on pavement, cozy tactile game sound'
  },
  {
    file: 'taxi-horn.mp3',
    duration_seconds: 0.9,
    prompt_influence: 0.55,
    text: 'Polite gentle short double beep of a small Japanese kei taxi horn at night, soft friendly'
  },
  {
    file: 'ui-select.mp3',
    duration_seconds: 0.5,
    prompt_influence: 0.6,
    text: 'Crisp nostalgic early-2000s Japanese PS2 RPG menu cursor tick sound, soft glassy click'
  },
  {
    file: 'ui-confirm.mp3',
    duration_seconds: 0.7,
    prompt_influence: 0.55,
    text: 'Warm nostalgic early-2000s Japanese adventure game menu confirm chime, soft harmonic bell'
  },
  {
    file: 'dialog-blip.mp3',
    duration_seconds: 0.5,
    prompt_influence: 0.6,
    text: 'Single very short soft muted wooden marimba dialogue typewriter blip, cozy retro Japanese game'
  },
  {
    file: 'night-ambience.mp3',
    duration_seconds: 8.0,
    prompt_influence: 0.4,
    loop: true,
    text: 'Peaceful quiet midnight Japanese backstreet ambience with soft gentle aquarium filter bubbles and faint calm night breeze'
  }
];

async function generateOne(apiKey, item) {
  const url = 'https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128';
  const basePayload = {
    text: item.text,
    duration_seconds: item.duration_seconds,
    prompt_influence: item.prompt_influence
  };
  if (item.loop) basePayload.loop = true;

  // Try latest v3 first; fallback without model_id if account tier rejects v3
  const payloads = [
    { ...basePayload, model_id: 'eleven_text_to_sound_v3' },
    basePayload
  ];

  let lastStatus = 0;
  let lastBody = '';
  for (let i = 0; i < payloads.length; i++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payloads[i])
    });
    if (res.ok) {
      const buf = new Uint8Array(await res.arrayBuffer());
      return buf;
    }
    lastStatus = res.status;
    lastBody = await res.text();
    if (res.status !== 400 && res.status !== 422) {
      throw new Error(`ElevenLabs HTTP ${res.status} for ${item.file}: ${lastBody}`);
    }
  }
  throw new Error(`ElevenLabs HTTP ${lastStatus} for ${item.file}: ${lastBody}`);
}

async function main() {
  const apiKey = await loadApiKey();
  if (!apiKey) {
    console.error('Error: ELEVENLABS_API_KEY not found in environment or .env');
    process.exit(1);
  }
  const force = process.argv.includes('--force');
  await fs.mkdir(OUT_DIR, { recursive: true });

  console.log(`[ElevenLabs] Generating ${SFX_LIST.length} SFX assets into ${OUT_DIR}...`);
  for (const item of SFX_LIST) {
    const outPath = path.join(OUT_DIR, item.file);
    if (!force) {
      try {
        const st = await fs.stat(outPath);
        if (st.size > 3000) {
          console.log(`  • ${item.file} (already exists, ${(st.size / 1024).toFixed(1)} KB)`);
          continue;
        }
      } catch {
        // file does not exist yet
      }
    }
    const bytes = await generateOne(apiKey, item);
    await fs.writeFile(outPath, bytes);
    console.log(`  ✓ ${item.file} (${(bytes.byteLength / 1024).toFixed(1)} KB)`);
  }
  console.log('[ElevenLabs] All SFX ready!');
}

main().catch((err) => {
  console.error('[ElevenLabs] Failed:', err.message);
  process.exit(1);
});
