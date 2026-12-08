import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import {
  AvatarAccessory,
  AvatarCharacterDesign,
  AvatarConfig,
  AvatarFrame,
  Language,
  ProfileBackground,
} from '../../types/game';
import { sanitizeName } from '../../services/storage/migration';
import { AvatarDisplay } from './AvatarDisplay';

interface AvatarCustomizerModalProps {
  name: string;
  config: AvatarConfig;
  unlockedCosmetics: string[];
  language: Language;
  onSave: (name: string, nextConfig: AvatarConfig) => void;
  onClose: () => void;
}

const DESIGNS: Array<{ id: AvatarCharacterDesign; labelEn: string; labelFa: string }> = [
  { id: 'futuristic', labelEn: 'Phantom · Shinobi', labelFa: 'فانتوم · شینوبی' },
  { id: 'robot', labelEn: 'Titan · Mecha', labelFa: 'تایتان · مکا' },
  { id: 'abstract', labelEn: 'Kitsune · Fox', labelFa: 'کیتسونه · روباه' },
  { id: 'explorer', labelEn: 'Nova · Aero Ace', labelFa: 'نوا · خلبان' },
  { id: 'scholar', labelEn: 'Viper · Recon', labelFa: 'وایپر · هکر' },
  { id: 'sentinel', labelEn: 'Valkyrie · Wing', labelFa: 'والکیری · بال نئون' },
];

const ACCESSORIES: Array<{ id: AvatarAccessory; labelEn: string; labelFa: string }> = [
  { id: 'none', labelEn: 'None', labelFa: 'بدون نشان' },
  { id: 'glasses', labelEn: 'Glasses', labelFa: 'عینک نئون' },
  { id: 'headphones', labelEn: 'Headphones', labelFa: 'هدست' },
  { id: 'antenna', labelEn: 'Antenna', labelFa: 'آنتن' },
  { id: 'visor', labelEn: 'Visor', labelFa: 'ویزور سایبری' },
  { id: 'halo', labelEn: 'Halo', labelFa: 'هاله نور' },
  { id: 'crown', labelEn: 'Crown', labelFa: 'تاج قهرمان' },
];

const FRAMES: Array<{ id: AvatarFrame; labelEn: string; labelFa: string }> = [
  { id: 'clean', labelEn: 'Clean', labelFa: 'ساده' },
  { id: 'circuit', labelEn: 'Circuit', labelFa: 'مدار' },
  { id: 'pulse', labelEn: 'Pulse', labelFa: 'پالس' },
  { id: 'diamond', labelEn: 'Diamond', labelFa: 'الماس' },
  { id: 'elite', labelEn: 'Elite', labelFa: 'نخبگان' },
];

const BACKGROUNDS: Array<{ id: ProfileBackground; labelEn: string; labelFa: string }> = [
  { id: 'slate', labelEn: 'Classic', labelFa: 'کلاسیک' },
  { id: 'grid', labelEn: 'Grid', labelFa: 'شبکه' },
  { id: 'horizon', labelEn: 'Horizon', labelFa: 'افق' },
  { id: 'prism', labelEn: 'Prism', labelFa: 'منشور' },
];

const COLORS = [
  '#00FFD1',
  '#01C4E7',
  '#8B00FF',
  '#F82D97',
  '#2EF8A0',
  '#FF6A00',
  '#FF0534',
  '#FFFF00',
];

export const AvatarCustomizerModal: React.FC<AvatarCustomizerModalProps> = ({
  name,
  config,
  unlockedCosmetics,
  language,
  onSave,
  onClose,
}) => {
  const isFa = language === 'fa';
  const [draftName, setDraftName] = useState(name);
  const [draft, setDraft] = useState<AvatarConfig>(config);

  const isUnlocked = (prefix: string, id: string) => {
    if (
      id === 'none' ||
      id === 'clean' ||
      id === 'slate' ||
      id === 'glasses' ||
      id === 'headphones' ||
      id === 'antenna' ||
      id === 'grid' ||
      id === 'prism'
    ) {
      return true;
    }
    return unlockedCosmetics.includes(`${prefix}:${id}`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="game-panel w-full max-w-xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5 animate-stage-enter">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3.5">
          <h2 className="font-display text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-wide">
            {isFa ? 'پروفایل و انتخاب قهرمان' : 'Player Profile & Hero Select'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isFa ? 'بستن' : 'Close'}
            className="w-11 h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-cyan-500 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Hero Portrait Preview + Callsign Input */}
        <div className="flex items-center gap-4 pb-4 border-b border-slate-200 dark:border-slate-800/80">
          <AvatarDisplay config={draft} size={88} />
          <div className="flex-1 space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 block">
              {isFa ? 'نام بازیکن' : 'Callsign / Player Name'}
            </label>
            <input
              type="text"
              maxLength={20}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:border-cyan-500 dark:focus:border-[#00FFD1]"
            />
          </div>
        </div>

        {/* Hero Roster */}
        <div className="space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            {isFa ? 'انتخاب کاراکتر نئون' : 'Choose Neon Hero'}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {DESIGNS.map((d) => {
              const selected = draft.design === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, design: d.id })}
                  className={`p-2.5 rounded-2xl text-xs font-bold border flex flex-col items-center gap-2 min-h-[44px] transition-all duration-150 ${
                    selected
                      ? 'border-cyan-600 dark:border-[#00FFD1] bg-cyan-500/15 text-cyan-800 dark:text-[#00FFD1] shadow-md dark:shadow-[0_0_16px_rgba(0,255,209,0.22)] -translate-y-0.5'
                      : 'border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:border-cyan-400'
                  }`}
                >
                  <AvatarDisplay
                    config={{ ...draft, design: d.id }}
                    size={62}
                    reducedMotion
                  />
                  <span className="truncate max-w-full">{isFa ? d.labelFa : d.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Frame Accent Colors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {isFa ? 'رنگ قاب اصلی' : 'Primary Frame Glow'}
            </div>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setDraft({ ...draft, primaryColor: c })}
                  aria-label={`Primary color ${c}`}
                  className={`w-10 h-10 rounded-lg border-2 transition-transform ${
                    draft.primaryColor === c
                      ? 'border-slate-900 dark:border-white scale-110 shadow-md'
                      : 'border-slate-300 dark:border-slate-700'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {isFa ? 'رنگ مکمل نئون' : 'Secondary Accent'}
            </div>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setDraft({ ...draft, secondaryColor: c })}
                  aria-label={`Secondary color ${c}`}
                  className={`w-10 h-10 rounded-lg border-2 transition-transform ${
                    draft.secondaryColor === c
                      ? 'border-slate-900 dark:border-white scale-110 shadow-md'
                      : 'border-slate-300 dark:border-slate-700'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Emblems / Overlays */}
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            {isFa ? 'نشان و اکسسوری قاب' : 'Crest Overlay'}
          </div>
          <div className="flex flex-wrap gap-2">
            {ACCESSORIES.map((acc) => {
              const ok = isUnlocked('accessory', acc.id);
              return (
                <button
                  key={acc.id}
                  type="button"
                  disabled={!ok}
                  onClick={() => setDraft({ ...draft, accessory: acc.id })}
                  className={`inline-flex items-center gap-1 min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold border ${
                    !ok
                      ? 'opacity-45 cursor-not-allowed border-slate-300 dark:border-slate-800 text-slate-500'
                      : draft.accessory === acc.id
                        ? 'border-cyan-600 dark:border-[#00FFD1] bg-cyan-500/15 text-cyan-800 dark:text-[#00FFD1]'
                        : 'border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {!ok && <Lock className="w-3 h-3" />}
                  <span>{isFa ? acc.labelFa : acc.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Frames & Aura */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {isFa ? 'سبک قاب' : 'Frame Style'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FRAMES.map((fr) => {
                const ok = isUnlocked('frame', fr.id);
                return (
                  <button
                    key={fr.id}
                    type="button"
                    disabled={!ok}
                    onClick={() => setDraft({ ...draft, frame: fr.id })}
                    className={`inline-flex items-center gap-1 min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold border ${
                      !ok
                        ? 'opacity-45 cursor-not-allowed border-slate-300 dark:border-slate-800 text-slate-500'
                        : draft.frame === fr.id
                          ? 'border-cyan-600 dark:border-[#00FFD1] bg-cyan-500/15 text-cyan-800 dark:text-[#00FFD1]'
                          : 'border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {!ok && <Lock className="w-3 h-3" />}
                    <span>{isFa ? fr.labelFa : fr.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {isFa ? 'سبک هاله' : 'Aura Tint'}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {BACKGROUNDS.map((bg) => {
                const ok = isUnlocked('bg', bg.id);
                return (
                  <button
                    key={bg.id}
                    type="button"
                    disabled={!ok}
                    onClick={() => setDraft({ ...draft, background: bg.id })}
                    className={`inline-flex items-center gap-1 min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-bold border ${
                      !ok
                        ? 'opacity-45 cursor-not-allowed border-slate-300 dark:border-slate-800 text-slate-500'
                        : draft.background === bg.id
                          ? 'border-cyan-600 dark:border-[#00FFD1] bg-cyan-500/15 text-cyan-800 dark:text-[#00FFD1]'
                          : 'border-slate-300 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {!ok && <Lock className="w-3 h-3" />}
                    <span>{isFa ? bg.labelFa : bg.labelEn}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {isFa ? 'انصراف' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(sanitizeName(draftName), draft);
              onClose();
            }}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#7c3aed] dark:from-[#00FFD1] dark:to-[#01C4E7] text-white dark:text-slate-950 font-display text-sm font-black shadow-md"
          >
            {isFa ? 'ذخیره تغییرات' : 'Save Hero'}
          </button>
        </div>
      </div>
    </div>
  );
};
