// Only return information needed to construct a tab. Never forward a provider
// response, source audio URL, session reference, or transcription verbatim.
export function normalize(raw) {
  const duration = Number(raw?.duration);
  if (!Number.isFinite(duration) || duration < 1 || duration > 3600) return null;
  const round = n => Math.round(n * 1000) / 1000;
  function times(rows) {
    if (!Array.isArray(rows)) return [];
    return rows.slice(0, 12000).map(x => typeof x === "number" ? x : x?.time ?? x?.start)
      .filter(t => Number.isFinite(t) && t >= 0 && t <= duration).map(round);
  }
  function segments(rows, notes = false) {
    if (!Array.isArray(rows)) return [];
    const out = [];
    for (const item of rows.slice(0, 2500)) {
      const a = item?.start, b = item?.end;
      if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a || b <= 0 || a >= duration) continue;
      let label = String(item.label ?? item.note ?? "").trim().replaceAll("♯","#").replaceAll("♭","b");
      if (notes) {
        if (Number.isInteger(item.midi) && item.midi >= 24 && item.midi <= 88) {
          label = "C C# D Eb E F F# G G# A Bb B".split(" ")[item.midi%12] + (Math.floor(item.midi/12)-1);
        }
        if (!/^[A-G][#b]?[0-7]$/.test(label) || (Number.isFinite(item.confidence) && item.confidence < .55)) continue;
      } else if (!/^[A-G][#b]?:?(?:maj|min|dim|aug|sus2|sus4|sus|add|m|M|5)?(?:13|11|9|7|6|4|2)?(?:\/[A-G][#b]?)?$/.test(label)) continue;
      out.push({start:round(Math.max(0,a)),end:round(Math.min(duration,b)),label});
    }
    return out;
  }
  const chords = segments(raw.segments ?? raw.chords);
  if (!chords.length) return null;
  const beat = raw.beat_structure;
  const tempo = Number(raw.tempo ?? raw.bpm);
  return {
    duration:round(duration),
    bpm:tempo >= 35 && tempo <= 255 ? round(tempo) : 0,
    beats:times(beat?.beat_positions ?? raw.beats),
    downbeats:times(beat?.barline_timeline ?? raw.downbeats),
    chords,
    bass:raw.bass_trust < .5 ? [] : segments(raw.bass_detected ?? raw.bass, true),
    melody:raw.melody_confidence < .5 ? [] : segments(raw.melody_segments ?? raw.melody, true)
  };
}
