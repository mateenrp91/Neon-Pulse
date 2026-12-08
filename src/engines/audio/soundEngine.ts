import {
  AudioSettings,
  DifficultyTier,
  FocusModeSettings,
  GameMode,
  HapticIntensity,
  ParityRule,
} from '../../types/game';
import { triggerNativeHaptic } from '../../services/native/androidBridge';

type TrackId = GameMode | 'menu' | 'focus' | 'ambient_chill';

interface TrackComposition {
  bpm: number;
  bassNotes: number[];
  leadNotes: number[];
  arpNotes: number[];
  padChords: number[][];
  kickSteps: number[];
  snareSteps: number[];
  hatSteps: number[];
  cutoffHz: number;
  padGain: number;
  bassGain: number;
  leadGain: number;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
}

/**
 * Brand-New Neon Arcade OST Engine
 * - 8 freshly composed tracks in distinct musical keys & driving synthwave/arcade grooves.
 * - Zero harsh white-noise hiss or raw clipping; sculpted sine/triangle voices + gentle stereo feedback echo.
 */
const TRACKS: Record<TrackId, TrackComposition> = {
  // 1. Menu ("Midnight Arcade"): 116 BPM · Am -> F -> C -> G outrun synth groove
  menu: {
    bpm: 116,
    leadWave: 'triangle',
    bassWave: 'triangle',
    bassNotes: [
      110.0, 0, 220.0, 0, 110.0, 0, 164.81, 0, 110.0, 0, 220.0, 0, 130.81, 0, 164.81, 0,
      87.31, 0, 174.61, 0, 87.31, 0, 130.81, 0, 87.31, 0, 174.61, 0, 110.0, 0, 130.81, 0,
      130.81, 0, 261.63, 0, 130.81, 0, 196.0, 0, 130.81, 0, 261.63, 0, 164.81, 0, 196.0, 0,
      98.0, 0, 196.0, 0, 98.0, 0, 146.83, 0, 98.0, 0, 196.0, 0, 123.47, 0, 146.83, 0,
    ],
    leadNotes: [
      440.0, 0, 523.25, 0, 659.25, 0, 0, 0, 783.99, 0, 659.25, 0, 523.25, 0, 440.0, 0,
      349.23, 0, 440.0, 0, 523.25, 0, 0, 0, 659.25, 0, 523.25, 0, 440.0, 0, 0, 0,
      523.25, 0, 659.25, 0, 783.99, 0, 0, 0, 1046.5, 0, 880.0, 0, 783.99, 0, 659.25, 0,
      587.33, 0, 659.25, 0, 783.99, 0, 0, 0, 659.25, 0, 587.33, 0, 493.88, 0, 0, 0,
    ],
    arpNotes: [
      220.0, 261.63, 329.63, 440.0, 329.63, 261.63, 329.63, 440.0,
      220.0, 261.63, 329.63, 440.0, 523.25, 440.0, 329.63, 261.63,
      174.61, 220.0, 261.63, 349.23, 261.63, 220.0, 261.63, 349.23,
      174.61, 220.0, 261.63, 349.23, 440.0, 349.23, 261.63, 220.0,
      261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 392.0, 523.25,
      261.63, 329.63, 392.0, 523.25, 659.25, 523.25, 392.0, 329.63,
      196.0, 246.94, 293.66, 392.0, 293.66, 246.94, 293.66, 392.0,
      196.0, 246.94, 293.66, 392.0, 493.88, 392.0, 293.66, 246.94,
    ],
    padChords: [
      [220.0, 261.63, 329.63],
      [174.61, 220.0, 261.63],
      [261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66],
    ],
    kickSteps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hatSteps: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0],
    cutoffHz: 1950,
    padGain: 0.044,
    bassGain: 0.21,
    leadGain: 0.125,
  },

  // 2. Number Rush ("Turbo Vector"): 128 BPM · Dm -> Bb -> Gm -> A high-velocity arcade run
  number_rush: {
    bpm: 128,
    leadWave: 'triangle',
    bassWave: 'triangle',
    bassNotes: [
      73.42, 0, 146.83, 73.42, 0, 146.83, 110.0, 0, 73.42, 0, 146.83, 0, 130.81, 0, 146.83, 0,
      116.54, 0, 233.08, 116.54, 0, 233.08, 174.61, 0, 116.54, 0, 196.0, 0, 174.61, 0, 146.83, 0,
      98.0, 0, 196.0, 98.0, 0, 196.0, 146.83, 0, 98.0, 0, 174.61, 0, 146.83, 0, 130.81, 0,
      110.0, 0, 220.0, 110.0, 0, 220.0, 164.81, 0, 110.0, 0, 138.59, 0, 164.81, 0, 196.0, 0,
    ],
    leadNotes: [
      587.33, 0, 698.46, 0, 880.0, 0, 1046.5, 0, 880.0, 0, 783.99, 0, 698.46, 0, 0, 0,
      466.16, 0, 587.33, 0, 698.46, 0, 932.33, 0, 880.0, 0, 698.46, 0, 587.33, 0, 0, 0,
      392.0, 0, 466.16, 0, 587.33, 0, 783.99, 0, 698.46, 0, 587.33, 0, 466.16, 0, 0, 0,
      440.0, 0, 554.37, 0, 659.25, 0, 880.0, 0, 1108.73, 0, 880.0, 0, 659.25, 0, 0, 0,
    ],
    arpNotes: [
      293.66, 349.23, 440.0, 587.33, 440.0, 349.23, 440.0, 587.33,
      293.66, 349.23, 440.0, 587.33, 698.46, 587.33, 440.0, 349.23,
      233.08, 293.66, 349.23, 466.16, 349.23, 293.66, 349.23, 466.16,
      233.08, 293.66, 349.23, 466.16, 587.33, 466.16, 349.23, 293.66,
      196.0, 233.08, 293.66, 392.0, 293.66, 233.08, 293.66, 392.0,
      196.0, 233.08, 293.66, 392.0, 466.16, 392.0, 293.66, 233.08,
      220.0, 277.18, 329.63, 440.0, 329.63, 277.18, 329.63, 440.0,
      220.0, 277.18, 329.63, 440.0, 554.37, 440.0, 329.63, 277.18,
    ],
    padChords: [
      [146.83, 174.61, 220.0],
      [116.54, 146.83, 174.61],
      [196.0, 233.08, 293.66],
      [220.0, 277.18, 329.63],
    ],
    kickSteps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    hatSteps: [0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0],
    cutoffHz: 2150,
    padGain: 0.04,
    bassGain: 0.22,
    leadGain: 0.125,
  },

  // 3. Sudden Death ("Reactor Critical"): 136 BPM · Em -> C -> D -> B intense bomb-fuse pulse
  sudden_death: {
    bpm: 136,
    leadWave: 'triangle',
    bassWave: 'triangle',
    bassNotes: [
      82.41, 82.41, 164.81, 82.41, 82.41, 164.81, 123.47, 0,
      82.41, 82.41, 164.81, 82.41, 146.83, 0, 123.47, 0,
      130.81, 130.81, 261.63, 130.81, 130.81, 261.63, 196.0, 0,
      146.83, 146.83, 293.66, 146.83, 123.47, 0, 185.0, 0,
      82.41, 82.41, 164.81, 82.41, 82.41, 164.81, 123.47, 0,
      82.41, 82.41, 164.81, 82.41, 146.83, 0, 123.47, 0,
      123.47, 123.47, 246.94, 123.47, 123.47, 185.0, 155.56, 0,
      123.47, 0, 155.56, 0, 185.0, 0, 246.94, 0,
    ],
    leadNotes: [
      659.25, 0, 783.99, 0, 987.77, 0, 0, 0, 1318.51, 0, 987.77, 0, 783.99, 0, 0, 0,
      523.25, 0, 659.25, 0, 783.99, 0, 0, 0, 880.0, 0, 783.99, 0, 659.25, 0, 0, 0,
      587.33, 0, 739.99, 0, 880.0, 0, 0, 0, 1174.66, 0, 880.0, 0, 739.99, 0, 0, 0,
      493.88, 0, 622.25, 0, 739.99, 0, 0, 0, 987.77, 0, 739.99, 0, 622.25, 0, 0, 0,
    ],
    arpNotes: [
      329.63, 392.0, 493.88, 659.25, 493.88, 392.0, 493.88, 659.25,
      329.63, 493.88, 659.25, 783.99, 659.25, 493.88, 392.0, 329.63,
      261.63, 329.63, 392.0, 523.25, 293.66, 369.99, 440.0, 587.33,
      246.94, 311.13, 369.99, 493.88, 369.99, 311.13, 369.99, 493.88,
      329.63, 392.0, 493.88, 659.25, 493.88, 392.0, 493.88, 659.25,
      329.63, 493.88, 659.25, 783.99, 659.25, 493.88, 392.0, 329.63,
      246.94, 311.13, 369.99, 493.88, 369.99, 311.13, 369.99, 493.88,
      246.94, 369.99, 493.88, 622.25, 493.88, 369.99, 311.13, 246.94,
    ],
    padChords: [
      [164.81, 196.0, 246.94],
      [130.81, 164.81, 196.0],
      [146.83, 185.0, 220.0],
      [123.47, 155.56, 185.0],
    ],
    kickSteps: [1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
    hatSteps: [0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1],
    cutoffHz: 2250,
    padGain: 0.038,
    bassGain: 0.22,
    leadGain: 0.13,
  },

  // 4. Shadow Memory ("Astral Echo"): 100 BPM · F#m9 -> Dmaj7 -> Bm7 -> C#m7 glassy bell pulse
  shadow_memory: {
    bpm: 100,
    leadWave: 'sine',
    bassWave: 'sine',
    bassNotes: [
      92.5, 0, 0, 0, 185.0, 0, 138.59, 0, 92.5, 0, 0, 0, 164.81, 0, 138.59, 0,
      146.83, 0, 0, 0, 293.66, 0, 220.0, 0, 146.83, 0, 0, 0, 185.0, 0, 146.83, 0,
      123.47, 0, 0, 0, 246.94, 0, 185.0, 0, 123.47, 0, 0, 0, 164.81, 0, 146.83, 0,
      138.59, 0, 0, 0, 277.18, 0, 207.65, 0, 138.59, 0, 164.81, 0, 185.0, 0, 138.59, 0,
    ],
    leadNotes: [
      369.99, 0, 440.0, 0, 554.37, 0, 659.25, 0, 554.37, 0, 440.0, 0, 369.99, 0, 0, 0,
      587.33, 0, 659.25, 0, 739.99, 0, 880.0, 0, 739.99, 0, 659.25, 0, 587.33, 0, 0, 0,
      493.88, 0, 587.33, 0, 739.99, 0, 659.25, 0, 587.33, 0, 493.88, 0, 440.0, 0, 0, 0,
      415.3, 0, 493.88, 0, 659.25, 0, 554.37, 0, 493.88, 0, 415.3, 0, 369.99, 0, 0, 0,
    ],
    arpNotes: [
      185.0, 0, 277.18, 0, 329.63, 0, 440.0, 0,
      185.0, 0, 329.63, 0, 440.0, 0, 554.37, 0,
      146.83, 0, 220.0, 0, 277.18, 0, 369.99, 0,
      146.83, 0, 277.18, 0, 369.99, 0, 440.0, 0,
      246.94, 0, 293.66, 0, 369.99, 0, 493.88, 0,
      246.94, 0, 369.99, 0, 493.88, 0, 587.33, 0,
      207.65, 0, 277.18, 0, 329.63, 0, 415.3, 0,
      207.65, 0, 329.63, 0, 415.3, 0, 554.37, 0,
    ],
    padChords: [
      [185.0, 220.0, 277.18, 329.63],
      [146.83, 185.0, 220.0, 277.18],
      [123.47, 146.83, 185.0, 220.0],
      [138.59, 164.81, 207.65, 246.94],
    ],
    kickSteps: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hatSteps: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    cutoffHz: 1650,
    padGain: 0.052,
    bassGain: 0.2,
    leadGain: 0.135,
  },

  // 5. Color Pulse ("Electric Pulse"): 122 BPM · Cm -> Ab -> Bb -> G vibrant synth arcade bounce
  color_pulse: {
    bpm: 122,
    leadWave: 'triangle',
    bassWave: 'triangle',
    bassNotes: [
      130.81, 0, 261.63, 0, 130.81, 0, 196.0, 0, 130.81, 0, 233.08, 0, 196.0, 0, 155.56, 0,
      103.83, 0, 207.65, 0, 103.83, 0, 155.56, 0, 103.83, 0, 196.0, 0, 155.56, 0, 130.81, 0,
      116.54, 0, 233.08, 0, 116.54, 0, 174.61, 0, 116.54, 0, 207.65, 0, 174.61, 0, 146.83, 0,
      98.0, 0, 196.0, 0, 98.0, 0, 146.83, 0, 98.0, 0, 174.61, 0, 196.0, 0, 233.08, 0,
    ],
    leadNotes: [
      523.25, 0, 622.25, 0, 783.99, 0, 0, 0, 932.33, 0, 783.99, 0, 622.25, 0, 0, 0,
      415.3, 0, 523.25, 0, 622.25, 0, 0, 0, 783.99, 0, 622.25, 0, 523.25, 0, 0, 0,
      466.16, 0, 587.33, 0, 698.46, 0, 0, 0, 830.61, 0, 698.46, 0, 587.33, 0, 0, 0,
      392.0, 0, 493.88, 0, 587.33, 0, 0, 0, 783.99, 0, 698.46, 0, 587.33, 0, 0, 0,
    ],
    arpNotes: [
      261.63, 311.13, 392.0, 523.25, 392.0, 311.13, 392.0, 523.25,
      261.63, 311.13, 392.0, 523.25, 622.25, 523.25, 392.0, 311.13,
      207.65, 261.63, 311.13, 415.3, 311.13, 261.63, 311.13, 415.3,
      207.65, 261.63, 311.13, 415.3, 523.25, 415.3, 311.13, 261.63,
      233.08, 293.66, 349.23, 466.16, 349.23, 293.66, 349.23, 466.16,
      233.08, 293.66, 349.23, 466.16, 587.33, 466.16, 349.23, 293.66,
      196.0, 246.94, 293.66, 392.0, 293.66, 246.94, 293.66, 392.0,
      196.0, 246.94, 293.66, 392.0, 493.88, 392.0, 293.66, 246.94,
    ],
    padChords: [
      [261.63, 311.13, 392.0],
      [207.65, 261.63, 311.13],
      [233.08, 293.66, 349.23],
      [196.0, 246.94, 293.66],
    ],
    kickSteps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hatSteps: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0],
    cutoffHz: 1980,
    padGain: 0.045,
    bassGain: 0.21,
    leadGain: 0.125,
  },

  // 6. Rule Switch ("Cyber Matrix"): 120 BPM · Gm -> Eb -> F -> D dynamic futuristic chiptune
  rule_switch: {
    bpm: 120,
    leadWave: 'triangle',
    bassWave: 'sine',
    bassNotes: [
      98.0, 0, 196.0, 0, 98.0, 0, 146.83, 0, 98.0, 0, 196.0, 0, 116.54, 0, 146.83, 0,
      77.78, 0, 155.56, 0, 77.78, 0, 116.54, 0, 77.78, 0, 155.56, 0, 98.0, 0, 116.54, 0,
      87.31, 0, 174.61, 0, 87.31, 0, 130.81, 0, 87.31, 0, 174.61, 0, 116.54, 0, 130.81, 0,
      146.83, 0, 293.66, 0, 146.83, 0, 220.0, 0, 146.83, 0, 185.0, 0, 220.0, 0, 146.83, 0,
    ],
    leadNotes: [
      392.0, 0, 466.16, 0, 587.33, 0, 783.99, 0, 698.46, 0, 587.33, 0, 466.16, 0, 0, 0,
      466.16, 0, 622.25, 0, 783.99, 0, 932.33, 0, 783.99, 0, 622.25, 0, 466.16, 0, 0, 0,
      523.25, 0, 698.46, 0, 880.0, 0, 1046.5, 0, 880.0, 0, 698.46, 0, 587.33, 0, 0, 0,
      587.33, 0, 739.99, 0, 880.0, 0, 1174.66, 0, 880.0, 0, 739.99, 0, 587.33, 0, 0, 0,
    ],
    arpNotes: [
      196.0, 233.08, 293.66, 392.0, 293.66, 233.08, 293.66, 392.0,
      196.0, 293.66, 392.0, 466.16, 392.0, 293.66, 233.08, 196.0,
      155.56, 196.0, 233.08, 311.13, 233.08, 196.0, 233.08, 311.13,
      155.56, 233.08, 311.13, 392.0, 311.13, 233.08, 196.0, 155.56,
      174.61, 220.0, 261.63, 349.23, 261.63, 220.0, 261.63, 349.23,
      174.61, 261.63, 349.23, 440.0, 349.23, 261.63, 220.0, 174.61,
      146.83, 185.0, 220.0, 293.66, 220.0, 185.0, 220.0, 293.66,
      146.83, 220.0, 293.66, 369.99, 293.66, 220.0, 185.0, 146.83,
    ],
    padChords: [
      [196.0, 233.08, 293.66],
      [155.56, 196.0, 233.08],
      [174.61, 220.0, 261.63],
      [146.83, 185.0, 220.0],
    ],
    kickSteps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hatSteps: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    cutoffHz: 1900,
    padGain: 0.045,
    bassGain: 0.21,
    leadGain: 0.125,
  },

  // 7. Chillwave Theme ("Starlight Drift"): 92 BPM · Em9 -> Cmaj7 -> Am9 -> Bm7
  ambient_chill: {
    bpm: 92,
    leadWave: 'sine',
    bassWave: 'sine',
    bassNotes: [
      82.41, 0, 0, 0, 164.81, 0, 0, 0, 82.41, 0, 0, 0, 123.47, 0, 164.81, 0,
      130.81, 0, 0, 0, 196.0, 0, 0, 0, 130.81, 0, 0, 0, 164.81, 0, 196.0, 0,
      110.0, 0, 0, 0, 164.81, 0, 0, 0, 110.0, 0, 0, 0, 196.0, 0, 164.81, 0,
      123.47, 0, 0, 0, 185.0, 0, 0, 0, 123.47, 0, 146.83, 0, 185.0, 0, 0, 0,
    ],
    leadNotes: [
      493.88, 0, 587.33, 0, 659.25, 0, 0, 0, 587.33, 0, 493.88, 0, 392.0, 0, 0, 0,
      523.25, 0, 659.25, 0, 783.99, 0, 0, 0, 659.25, 0, 523.25, 0, 493.88, 0, 0, 0,
      440.0, 0, 523.25, 0, 659.25, 0, 0, 0, 587.33, 0, 523.25, 0, 440.0, 0, 0, 0,
      493.88, 0, 587.33, 0, 739.99, 0, 0, 0, 659.25, 0, 587.33, 0, 493.88, 0, 0, 0,
    ],
    arpNotes: Array(64).fill(0),
    padChords: [
      [164.81, 196.0, 246.94, 293.66],
      [130.81, 164.81, 196.0, 246.94],
      [220.0, 261.63, 329.63, 392.0],
      [246.94, 293.66, 369.99, 440.0],
    ],
    kickSteps: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
    snareSteps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    hatSteps: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    cutoffHz: 1500,
    padGain: 0.052,
    bassGain: 0.18,
    leadGain: 0.13,
  },

  // 8. Focus Flow ("Zen Crystal"): 80 BPM · Fmaj7 -> C -> Dm7 -> Bb calm glassy chimes
  focus: {
    bpm: 80,
    leadWave: 'sine',
    bassWave: 'sine',
    bassNotes: [
      87.31, 0, 0, 0, 0, 0, 0, 0, 87.31, 0, 0, 0, 0, 0, 0, 0,
      130.81, 0, 0, 0, 0, 0, 0, 0, 130.81, 0, 0, 0, 0, 0, 0, 0,
      146.83, 0, 0, 0, 0, 0, 0, 0, 146.83, 0, 0, 0, 0, 0, 0, 0,
      116.54, 0, 0, 0, 0, 0, 0, 0, 116.54, 0, 0, 0, 0, 0, 0, 0,
    ],
    leadNotes: [
      523.25, 0, 0, 0, 659.25, 0, 0, 0, 698.46, 0, 0, 0, 659.25, 0, 0, 0,
      523.25, 0, 0, 0, 587.33, 0, 0, 0, 659.25, 0, 0, 0, 523.25, 0, 0, 0,
      440.0, 0, 0, 0, 523.25, 0, 0, 0, 587.33, 0, 0, 0, 523.25, 0, 0, 0,
      466.16, 0, 0, 0, 587.33, 0, 0, 0, 698.46, 0, 0, 0, 587.33, 0, 0, 0,
    ],
    arpNotes: Array(64).fill(0),
    padChords: [
      [174.61, 220.0, 261.63],
      [130.81, 196.0, 261.63],
      [146.83, 220.0, 261.63],
      [116.54, 174.61, 233.08],
    ],
    kickSteps: Array(16).fill(0),
    snareSteps: Array(16).fill(0),
    hatSteps: Array(16).fill(0),
    cutoffHz: 1080,
    padGain: 0.056,
    bassGain: 0.14,
    leadGain: 0.11,
  },
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private echoDelay: DelayNode | null = null;
  private sfxGain: GainNode | null = null;

  private schedulerTimer: ReturnType<typeof setInterval> | null = null;
  private nextNoteTime = 0;
  private currentStep = 0;
  private currentMode: GameMode | 'menu' = 'menu';
  private activeTrack: TrackId | null = null;

  private comboIntensity = 0;
  private urgencyLevel = 0;
  private tierIntensity: DifficultyTier = 'easy';
  private parityPolarity: ParityRule = 'even';

  private audioSettings: AudioSettings = {
    enabled: true,
    masterVolume: 0.85,
    musicVolume: 0.55,
    menuMusicVolume: 0.85,
    gameplayMusicVolume: 0.8,
    sfxVolume: 0.85,
    muted: false,
    musicTheme: 'auto',
  };

  private focusSettings: FocusModeSettings = {
    enabled: false,
    animationIntensity: 'standard',
    backgroundMovement: true,
    musicEnabled: true,
    sfxEnabled: true,
    visualDistractions: 'medium',
    highContrast: false,
    transitionEffects: true,
    simplifiedHud: false,
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -8;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 3;
      this.compressor.attack.value = 0.006;
      this.compressor.release.value = 0.18;

      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.musicFilter = this.ctx.createBiquadFilter();
      this.sfxGain = this.ctx.createGain();

      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 1950;
      this.musicFilter.Q.value = 0.55;

      // Subtle warm arcade echo bus for synthwave spatial depth
      this.echoDelay = this.ctx.createDelay(0.5);
      this.echoDelay.delayTime.value = 0.19;
      const echoFeedback = this.ctx.createGain();
      echoFeedback.gain.value = 0.21;
      const echoLP = this.ctx.createBiquadFilter();
      echoLP.type = 'lowpass';
      echoLP.frequency.value = 1180;
      const echoWet = this.ctx.createGain();
      echoWet.gain.value = 0.22;

      this.musicFilter.connect(this.musicGain);
      this.musicFilter.connect(this.echoDelay);
      this.echoDelay.connect(echoLP);
      echoLP.connect(echoFeedback);
      echoFeedback.connect(this.echoDelay);
      echoLP.connect(echoWet);
      echoWet.connect(this.musicGain);

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlockFromGesture() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'running') {
      if (!this.schedulerTimer && this.isMusicAllowed()) {
        this.startMusic(this.currentMode);
      }
    } else if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          if (!this.schedulerTimer && this.isMusicAllowed()) {
            this.startMusic(this.currentMode);
          }
        })
        .catch(() => {});
    }
  }

  public updateSettings(audio: AudioSettings, focus: FocusModeSettings) {
    this.audioSettings = audio;
    this.focusSettings = focus;
    this.applyVolumes();

    if (!this.isMusicAllowed()) {
      this.stopMusicLoopOnly();
    } else if (this.ctx && this.ctx.state === 'running') {
      const desired = this.resolveTrack(this.currentMode);
      if (desired !== this.activeTrack || !this.schedulerTimer) {
        this.startMusic(this.currentMode);
      }
    }
  }

  private isMusicAllowed(): boolean {
    return (
      this.audioSettings.enabled &&
      !this.audioSettings.muted &&
      this.audioSettings.musicTheme !== 'silent' &&
      !(this.focusSettings.enabled && !this.focusSettings.musicEnabled)
    );
  }

  private isSfxAllowed(): boolean {
    return (
      this.audioSettings.enabled &&
      !this.audioSettings.muted &&
      !(this.focusSettings.enabled && !this.focusSettings.sfxEnabled)
    );
  }

  private resolveTrack(mode: GameMode | 'menu'): TrackId {
    if (this.focusSettings.enabled || this.audioSettings.musicTheme === 'focus') {
      return 'focus';
    }
    if (this.audioSettings.musicTheme === 'ambient') {
      return 'ambient_chill';
    }
    if (this.audioSettings.musicTheme === 'energetic') {
      return mode === 'menu' ? 'number_rush' : mode;
    }
    return mode;
  }

  private applyVolumes() {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const master =
      this.audioSettings.enabled && !this.audioSettings.muted
        ? Math.min(0.9, this.audioSettings.masterVolume)
        : 0;

    const channelScale =
      this.currentMode === 'menu'
        ? this.audioSettings.menuMusicVolume
        : this.audioSettings.gameplayMusicVolume;

    const musicVol = this.isMusicAllowed()
      ? this.audioSettings.musicVolume * channelScale * 0.65
      : 0;

    const sfxVol = this.isSfxAllowed() ? this.audioSettings.sfxVolume * 0.85 : 0;

    this.masterGain.gain.setTargetAtTime(master, now, 0.04);
    this.musicGain.gain.setTargetAtTime(musicVol, now, 0.06);
    this.sfxGain.gain.setTargetAtTime(sfxVol, now, 0.04);
  }

  private updateDynamicFilter() {
    if (this.ctx && this.musicFilter && this.activeTrack) {
      const comp = TRACKS[this.activeTrack];
      const tierBoost =
        this.tierIntensity === 'hard' ? 240 : this.tierIntensity === 'medium' ? 120 : 0;
      const parityTilt =
        this.currentMode === 'color_pulse' && this.parityPolarity === 'odd' ? 140 : 0;
      const urgencyBoost = this.urgencyLevel * 420;
      const cutoff = Math.min(
        2600,
        comp.cutoffHz + this.comboIntensity * 45 + tierBoost + parityTilt + urgencyBoost
      );
      this.musicFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.16);
    }
  }

  public setComboIntensity(combo: number) {
    this.comboIntensity = Math.max(0, Math.min(20, combo));
    this.updateDynamicFilter();
  }

  public setUrgencyLevel(urgency: number) {
    this.urgencyLevel = Math.max(0, Math.min(1, urgency));
    this.updateDynamicFilter();
  }

  public setDifficultyTier(tier: DifficultyTier) {
    this.tierIntensity = tier;
    this.updateDynamicFilter();
  }

  public setParityPolarity(parity: ParityRule) {
    this.parityPolarity = parity;
    this.updateDynamicFilter();
  }

  public startMusic(mode: GameMode | 'menu') {
    this.currentMode = mode;
    this.applyVolumes();

    if (!this.isMusicAllowed()) {
      this.stopMusicLoopOnly();
      return;
    }

    const track = this.resolveTrack(mode);
    if (this.activeTrack === track && this.schedulerTimer) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    this.stopMusicLoopOnly();
    this.activeTrack = track;
    this.currentStep = 0;
    this.nextNoteTime = ctx.currentTime + 0.05;
    this.updateDynamicFilter();

    this.schedulerTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || !this.activeTrack) return;
      const comp = TRACKS[this.activeTrack];
      const tempoBoost = 1 + this.urgencyLevel * 0.06;
      const stepDuration = 60 / (comp.bpm * tempoBoost) / 4;

      while (this.nextNoteTime < this.ctx.currentTime + 0.16) {
        this.scheduleStep(comp, this.currentStep, this.nextNoteTime, stepDuration);
        this.nextNoteTime += stepDuration;
        this.currentStep = (this.currentStep + 1) % 64;
      }
    }, 28);
  }

  private scheduleStep(
    comp: TrackComposition,
    step: number,
    time: number,
    stepDur: number
  ) {
    if (!this.ctx || !this.musicFilter || !this.musicGain) return;

    const barStep = step % 16;
    const barIdx = Math.floor(step / 16) % comp.padChords.length;

    // 1. Punchy Outrun Bassline
    const bassFreq = comp.bassNotes[step];
    if (bassFreq > 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = comp.bassWave;
      osc.frequency.setValueAtTime(bassFreq, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(comp.bassGain, time + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 1.75);

      osc.connect(gain);
      gain.connect(this.musicFilter);
      osc.start(time);
      osc.stop(time + stepDur * 1.85);
    }

    // 2. Driving 16th-Note Synthwave Arpeggio
    const arpFreq = comp.arpNotes[step];
    if (arpFreq > 0) {
      const arpOsc = this.ctx.createOscillator();
      const arpGain = this.ctx.createGain();
      arpOsc.type = 'sine';
      arpOsc.frequency.setValueAtTime(arpFreq, time);
      const arpPeak = 0.044 + Math.min(0.025, this.comboIntensity * 0.002);
      arpGain.gain.setValueAtTime(0.0001, time);
      arpGain.gain.linearRampToValueAtTime(arpPeak, time + 0.01);
      arpGain.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 1.35);

      arpOsc.connect(arpGain);
      arpGain.connect(this.musicFilter);
      arpOsc.start(time);
      arpOsc.stop(time + stepDur * 1.45);
    }

    // 3. Expressive Neon Arcade Lead (harmonic body without buzz)
    const leadFreq = comp.leadNotes[step];
    if (leadFreq > 0) {
      const osc = this.ctx.createOscillator();
      const subOsc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = comp.leadWave;
      subOsc.type = 'sine';
      osc.frequency.setValueAtTime(leadFreq, time);
      subOsc.frequency.setValueAtTime(leadFreq * 0.5, time);

      const peak = comp.leadGain + Math.min(0.028, this.comboIntensity * 0.002);
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(peak, time + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 3.0);

      const subGain = this.ctx.createGain();
      subGain.gain.value = 0.34;

      osc.connect(gain);
      subOsc.connect(subGain);
      subGain.connect(gain);
      gain.connect(this.musicFilter);

      osc.start(time);
      subOsc.start(time);
      osc.stop(time + stepDur * 3.1);
      subOsc.stop(time + stepDur * 3.1);
    }

    // 4. Warm Stereo Pad Chords on Downbeats
    if (barStep === 0) {
      const chord = comp.padChords[barIdx];
      chord.forEach((f) => {
        if (!this.ctx || !this.musicFilter) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, time);

        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.linearRampToValueAtTime(comp.padGain, time + stepDur * 3.2);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 15.0);

        osc.connect(gain);
        gain.connect(this.musicFilter);
        osc.start(time);
        osc.stop(time + stepDur * 15.3);
      });
    }

    // 5. Punchy Clean 808 Sub-Kick
    if (comp.kickSteps[barStep]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(118, time);
      osc.frequency.exponentialRampToValueAtTime(43, time + 0.11);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(0.22, time + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);

      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(time);
      osc.stop(time + 0.15);
    }

    // 6. Clean Tonal Synth Rim-Snap (zero static white noise)
    if (comp.snareSteps[barStep]) {
      const bodyOsc = this.ctx.createOscillator();
      const bodyGain = this.ctx.createGain();
      bodyOsc.type = 'triangle';
      bodyOsc.frequency.setValueAtTime(260, time);
      bodyOsc.frequency.exponentialRampToValueAtTime(132, time + 0.055);
      bodyGain.gain.setValueAtTime(0.0001, time);
      bodyGain.gain.linearRampToValueAtTime(0.085, time + 0.005);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.065);
      bodyOsc.connect(bodyGain);
      bodyGain.connect(this.musicGain);
      bodyOsc.start(time);
      bodyOsc.stop(time + 0.075);
    }

    // 7. Crisp Tonal Hi-Tick (pure sine shimmer, zero hiss)
    if (comp.hatSteps[barStep]) {
      const tickOsc = this.ctx.createOscillator();
      const tGain = this.ctx.createGain();
      tickOsc.type = 'sine';
      tickOsc.frequency.setValueAtTime(1680, time);
      tickOsc.frequency.exponentialRampToValueAtTime(1040, time + 0.024);

      tGain.gain.setValueAtTime(0.0001, time);
      tGain.gain.linearRampToValueAtTime(0.022, time + 0.004);
      tGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.028);

      tickOsc.connect(tGain);
      tGain.connect(this.musicGain);
      tickOsc.start(time);
      tickOsc.stop(time + 0.035);
    }
  }

  private stopMusicLoopOnly() {
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.activeTrack = null;
  }

  public stopAll() {
    this.stopMusicLoopOnly();
  }

  public pausePlayback() {
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
  }

  public resumePlayback() {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx
        .resume()
        .then(() => {
          if (this.isMusicAllowed() && !this.schedulerTimer) {
            this.startMusic(this.currentMode);
          }
        })
        .catch(() => {});
    } else if (this.isMusicAllowed() && !this.schedulerTimer) {
      this.startMusic(this.currentMode);
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'triangle',
    peak = 0.15,
    slideTo?: number,
    delaySec = 0
  ) {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.sfxGain || !this.isSfxAllowed()) return;

      const safeFreq = Number.isFinite(freq) ? Math.max(30, Math.min(8000, freq)) : 440;
      const safeDur = Number.isFinite(durationSec) ? Math.max(0.02, Math.min(2, durationSec)) : 0.1;
      const safePeak = Number.isFinite(peak) ? Math.max(0.001, Math.min(0.4, peak)) : 0.12;
      const safeDelay = Number.isFinite(delaySec) ? Math.max(0, delaySec) : 0;

      const now = ctx.currentTime + safeDelay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(safeFreq, now);
      if (slideTo && Number.isFinite(slideTo)) {
        const safeSlide = Math.max(30, Math.min(8000, slideTo));
        osc.frequency.exponentialRampToValueAtTime(safeSlide, now + safeDur);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(safePeak, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + safeDur);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + safeDur + 0.02);
    } catch {
      // Safeguard against rapid voice overload or locked AudioContext
    }
  }

  public playButtonClick() {
    this.playTone(620, 0.055, 'sine', 0.11, 840);
  }

  public playNav() {
    this.playTone(500, 0.05, 'sine', 0.095, 660);
  }

  public playCorrect(combo = 1) {
    const notes = [523.25, 587.33, 659.25, 783.99, 880, 987.77, 1046.5, 1174.66];
    const freq = notes[(combo - 1) % notes.length];
    this.playTone(freq, 0.11, 'triangle', 0.13, freq * 1.05);
    if (combo >= 4) {
      this.playTone(freq * 1.5, 0.09, 'sine', 0.075, undefined, 0.02);
    }
  }

  public playError() {
    this.playTone(215, 0.13, 'triangle', 0.13, 145);
  }

  public playRuleShift() {
    this.playTone(587.33, 0.1, 'sine', 0.12, 739.99);
    this.playTone(880.0, 0.14, 'sine', 0.12, 1174.66, 0.065);
  }

  public playHint() {
    this.playTone(660, 0.14, 'sine', 0.14, 990);
  }

  public playTimerWarning() {
    this.playTone(740, 0.075, 'sine', 0.1);
  }

  public playFuseTick(urgency = 0.5) {
    const freq = 680 + urgency * 340;
    this.playTone(freq, 0.05, 'sine', 0.1 + urgency * 0.05);
  }

  public playBombExplosion() {
    try {
      const ctx = this.ensureContext();
      if (!ctx || !this.sfxGain || !this.isSfxAllowed()) return;

      const now = ctx.currentTime;
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(125, now);
      sub.frequency.exponentialRampToValueAtTime(38, now + 0.45);
      subGain.gain.setValueAtTime(0.28, now);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
      sub.connect(subGain);
      subGain.connect(this.sfxGain);
      sub.start(now);
      sub.stop(now + 0.5);

      const low = ctx.createOscillator();
      const lowGain = ctx.createGain();
      low.type = 'triangle';
      low.frequency.setValueAtTime(92, now);
      low.frequency.exponentialRampToValueAtTime(32, now + 0.35);
      lowGain.gain.setValueAtTime(0.18, now);
      lowGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
      low.connect(lowGain);
      lowGain.connect(this.sfxGain);
      low.start(now);
      low.stop(now + 0.4);
    } catch {
      // Ignore audio scheduling limits
    }
  }

  public playCountdownTick(isGo = false) {
    if (isGo) {
      this.playTone(784, 0.18, 'sine', 0.16, 1046.5);
      this.playTone(1046.5, 0.18, 'triangle', 0.11, 1318.5, 0.04);
    } else {
      this.playTone(480, 0.08, 'sine', 0.12);
    }
  }

  public playComplete(stars: number) {
    const notes =
      stars >= 3
        ? [523.25, 659.25, 783.99, 1046.5]
        : [440, 554.37, 659.25];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, 'sine', 0.15, undefined, idx * 0.085);
    });
  }

  public playGameOver() {
    [349.23, 311.13, 261.63].forEach((n, idx) => {
      this.playTone(n, 0.2, 'triangle', 0.14, undefined, idx * 0.12);
    });
  }

  public playAchievementUnlock() {
    [587.33, 739.99, 880, 1174.66].forEach((n, idx) => {
      this.playTone(n, 0.2, 'sine', 0.15, undefined, idx * 0.08);
    });
  }

  public playDualTaskTone(kind: 'high' | 'low') {
    this.playTone(kind === 'high' ? 880 : 330, 0.16, 'sine', 0.13);
  }
}

export const soundEngine = new SoundEngine();

export function triggerHaptic(
  intensity: HapticIntensity,
  pattern: 'tap' | 'error' | 'milestone' = 'tap'
) {
  if (intensity === 'off') return;
  if (triggerNativeHaptic(intensity, pattern)) {
    return;
  }
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  const scale = intensity === 'soft' ? 0.6 : intensity === 'medium' ? 1 : 1.5;
  try {
    if (pattern === 'tap') {
      navigator.vibrate(Math.round(12 * scale));
    } else if (pattern === 'error') {
      navigator.vibrate([Math.round(28 * scale), 30, Math.round(28 * scale)]);
    } else {
      navigator.vibrate([Math.round(18 * scale), 25, Math.round(35 * scale)]);
    }
  } catch {
    // Ignore unsupported platforms
  }
}
