// SPDX-License-Identifier: MPL-2.0
// SPDX-FileCopyrightText: 2026 Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>
//
// Browser host for the Bioacoustic Philharmonic (AffineScript rewrite).
//
// This is the other half of the program. `src/Host.affine` declares 29
// `extern fn`s; the WASM backend emits one `(import "env" "<name>")` per
// declaration, and this file is the `env` import object that supplies them.
// The host owns the outside world — Web Audio, the sequencer clock, Web MIDI,
// the microphone, the analyser and the three exports — while the guest owns the
// state (chairs, EQ, sequencer position, baton dynamics).
//
// EVERY FUNCTION BELOW IS A PLACEHOLDER THAT RETURNS `BH_NOT_READY` (-3), not 0.
// A no-op reporting success would let the UI say "MIDI connected" when nothing
// was. The guest distinguishes the codes (see Host.affine), so an unwired host
// is visible in the interface instead of silently pretending.
//
// Usage, once `./build.sh` has produced dist/Philharmonic.wasm:
//   node host/host.mjs          # smoke: load the artifact and list the surface
// or, in a page, import `env` from here and pass it to affinescript-tea's
// TeaApp as the import object.

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const WASM_PATH = join(here, "..", "dist", "Philharmonic.wasm");

// Host.affine's status vocabulary, repeated here because the host is the one
// that produces it.
const BH_OK = 0;
const BH_NO_SUCH_TARGET = -1;
const BH_DENIED = -2;
const BH_NOT_READY = -3;
const BH_OUT_OF_RANGE = -4;

const unwired = (name) => {
  // One line per call, only when someone is listening: a stubbed host should be
  // noisy in development and invisible in production.
  if (process.env.PHILHARMONIC_TRACE === "1") console.warn(`host: ${name} not implemented`);
  return BH_NOT_READY;
};

// ── The import object ───────────────────────────────────────────────────────
// Names and arities must match src/Host.affine exactly; a mismatch is a WASM
// link error, which is the failure we want (loud, at load) rather than a
// silently missing import.

export const env = {
  // Web Audio: the 10-band chain and the master bus
  audio_set_eq_gain(band, db_milli) {
    // Guard the range the guest promised, so a host bug surfaces as a code.
    if (band < 0 || band > 9) return BH_NO_SUCH_TARGET;
    if (db_milli < -18000 || db_milli > 18000) return BH_OUT_OF_RANGE;
    return unwired("audio_set_eq_gain");
  },
  audio_set_master(level_milli) {
    if (level_milli < 0 || level_milli > 1000) return BH_OUT_OF_RANGE;
    return unwired("audio_set_master");
  },
  audio_start: () => unwired("audio_start"),
  audio_stop: () => unwired("audio_stop"),

  // The podium
  audio_note_on(channel, freq_hz, velocity) {
    if (channel < 1 || channel > 9) return BH_NO_SUCH_TARGET;
    if (velocity < 1 || velocity > 127) return BH_OUT_OF_RANGE;
    return unwired("audio_note_on");
  },
  audio_note_off: (channel) => (channel < 1 || channel > 9 ? BH_NO_SUCH_TARGET : unwired("audio_note_off")),
  audio_set_mute(channel, muted) {
    if (channel < 1 || channel > 9) return BH_NO_SUCH_TARGET;
    if (muted !== 0 && muted !== 1) return BH_OUT_OF_RANGE;
    return unwired("audio_set_mute");
  },

  // The sequencer clock — the host owns the time, the guest is told the step
  seq_start(bpm, steps) {
    if (bpm < 30 || bpm > 300) return BH_OUT_OF_RANGE;
    if (steps !== 16) return BH_OUT_OF_RANGE;
    return unwired("seq_start");
  },
  seq_stop: () => unwired("seq_stop"),
  seq_next_step: () => unwired("seq_next_step"),

  // Web MIDI
  midi_request_access: () => unwired("midi_request_access"),
  midi_send_note: (channel, note, velocity) => {
    if (channel < 1 || channel > 16) return BH_NO_SUCH_TARGET;
    if (note < 0 || note > 127 || velocity < 0 || velocity > 127) return BH_OUT_OF_RANGE;
    return unwired("midi_send_note");
  },
  midi_port_name_len: () => unwired("midi_port_name_len"),
  midi_port_name_byte: (offset) => (offset < 0 ? BH_OUT_OF_RANGE : unwired("midi_port_name_byte")),

  // The bio-sampler and preamp
  sampler_arm: () => unwired("sampler_arm"),
  sampler_disarm: () => unwired("sampler_disarm"),
  sampler_level_milli: () => unwired("sampler_level_milli"),
  sampler_capture: (max_ms) => (max_ms <= 0 ? BH_OUT_OF_RANGE : unwired("sampler_capture")),
  sampler_play: (velocity) => (velocity < 1 || velocity > 127 ? BH_OUT_OF_RANGE : unwired("sampler_play")),
  sampler_assign_chair: (channel) => (channel < 1 || channel > 9 ? BH_NO_SUCH_TARGET : unwired("sampler_assign_chair")),

  // The analyser and the bat detector
  analyser_start: (fft_size) => {
    // A power of two from 32 to 32768, as the Web Audio spec requires.
    const ok = fft_size >= 32 && fft_size <= 32768 && (fft_size & (fft_size - 1)) === 0;
    return ok ? unwired("analyser_start") : BH_OUT_OF_RANGE;
  },
  analyser_stop: () => unwired("analyser_stop"),
  analyser_peak_hz: () => unwired("analyser_peak_hz"),
  analyser_bin_milli: (bin) => (bin < 0 ? BH_OUT_OF_RANGE : unwired("analyser_bin_milli")),
  analyser_bins: () => unwired("analyser_bins"),
  bat_detector: (enabled) => (enabled !== 0 && enabled !== 1 ? BH_OUT_OF_RANGE : unwired("bat_detector")),

  // Export
  export_wav: () => unwired("export_wav"),
  export_midi: () => unwired("export_midi"),
  export_png: () => unwired("export_png"),
};

// ── Boot ────────────────────────────────────────────────────────────────────

export async function load(bytes) {
  // The TEA runtime (affinescript-tea) discovers the model from the
  // `affinescript.tea_layout` custom section and drives init/update/view. This
  // loader only supplies the import object and hands back the instance; wiring
  // TeaApp in a page is the browser's job.
  const { instance } = await WebAssembly.instantiate(bytes, { env });
  return instance;
}

async function main() {
  let bytes;
  try {
    bytes = await readFile(WASM_PATH);
  } catch {
    console.error(`WASM not found at ${WASM_PATH}. Run ./build.sh first.`);
    process.exitCode = 1;
    return;
  }

  const instance = await load(bytes);
  const exports = Object.keys(instance.exports);
  console.log("Philharmonic WASM loaded:", exports.length, "exports");
  console.log("Host surface:", Object.keys(env).length, "functions —",
              "all stubbed at BH_NOT_READY until the engine is written");
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
