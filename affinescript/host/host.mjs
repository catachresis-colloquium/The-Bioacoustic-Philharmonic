// SPDX-License-Identifier: MPL-2.0
// SPDX-FileCopyrightText: 2026 Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>
//
// Browser host for the Bioacoustic Philharmonic (AffineScript rewrite).
//
// This is the other half of the program: it loads the compiled WASM via
// affinescript-tea's TeaApp and supplies the `extern fn` host functions the
// program calls. The host owns the outside world — Web Audio (the DSP chain),
// Web MIDI, the microphone/sampler, and the DOM — while the WASM program
// owns the state (chairs, EQ, sequencer, baton dynamics).
//
// The audio engine, MIDI bridge and sampler are the work that follows; this
// skeleton wires the TEA run loop and marks where each host surface lands.
//
// Usage (after ./build.sh):
//   node host/host.mjs            (smoke: load the WASM, run init)
//   or serve the directory and open the page that imports this module.

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const WASM_PATH = join(here, "..", "dist", "Philharmonic.wasm");

// ── Host surface (extern fn) ────────────────────────────────────────────────
// Each entry is a host function the program may call. Signatures are declared
// in the .affine source with `extern fn`; the host supplies the implementation.
// Nothing crosses the boundary as a string — the guest only ever sees integers
// and the host owns the message text (the consumer on-ramp pattern).

const host = {
  // Web Audio: the 10-band biquad chain (31 Hz–16 kHz), master compressor,
  // and the post-EQ recorder. Driven by the model's EqBand gains.
  audio: {
    setEqGain(band, db) { /* unwired: biquad.gain.value */ return 0; },
    setMaster(level) { /* unwired: masterGain.gain.value */ return 0; },
    playNote(channel, freq, velocity) { /* unwired: oscillator + gain envelope */ return 0; },
  },
  // Web MIDI: route each chair out on MIDI channels 1–16; accept hardware
  // input to play the orchestra live.
  midi: {
    sendNote(channel, note, velocity) { /* unwired: midiOutput.send([0x90 | ch, note, vel]) */ return 0; },
    connect() { /* unwired: navigator.requestMIDIAccess() */ return 0; },
  },
  // Microphone / bio-sampler: capture a sample, trim it, onboard it as a
  // custom chair. Demo samples (dog bark, owl hoot) ship with the host.
  sampler: {
    armMicrophone() { /* unwired: getUserMedia + preamp (pad, HPF, clip) */ return 0; },
    captureSample() { /* unwired: record + trim */ return 0; },
  },
};

// ── Boot ────────────────────────────────────────────────────────────────────

async function main() {
  let bytes;
  try {
    bytes = await readFile(WASM_PATH);
  } catch {
    console.error(`WASM not found at ${WASM_PATH}. Run ./build.sh first.`);
    process.exit(1);
  }

  // The TEA runtime (affinescript-tea) discovers the model from the
  // `affinescript.tea_layout` custom section and drives init/update/view.
  // In the browser, import { TeaApp } from "@hyperpolymath/affinescript-tea"
  // and call TeaApp.load(url, { imports: host }). This Node smoke path only
  // verifies the artifact loads; the interactive run loop is the browser's.
  const { instance } = await WebAssembly.instantiate(bytes, { host });
  console.log("Philharmonic WASM loaded:", Object.keys(instance.exports).length, "exports");
  console.log("Host surface ready:", Object.keys(host).join(", "));
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
