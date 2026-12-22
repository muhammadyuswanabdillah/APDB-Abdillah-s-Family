import React, { useState } from 'react';
import {
  CloudRain,
  Disc,
  Film,
  Gamepad2,
  Quote,
  Shuffle,
} from 'lucide-react';
import { SpinWheelPanel } from './fun/SpinWheelPanel';
import { FamilyMiniGamesPanel } from './fun/FamilyMiniGamesPanel';
import { AmbientSoundboardPanel } from './fun/AmbientSoundboardPanel';
import { MovieNightPanel } from './fun/MovieNightPanel';
import { RaffleArisanSpinnerPanel } from './fun/RaffleArisanSpinnerPanel';
import { DailyChallengeQuoteCard } from './fun/DailyChallengeQuoteCard';

type FunSubTab = 'wheel' | 'games' | 'ambient' | 'movie' | 'raffle' | 'challenge';

interface FamilyFunHubProps {
  uid: string;
}

const FUN_TABS: Array<{
  id: FunSubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'wheel', label: 'Roda Putar', icon: Disc },
  { id: 'games', label: 'Mini-Game', icon: Gamepad2 },
  { id: 'ambient', label: 'Suara Santai', icon: CloudRain },
  { id: 'movie', label: 'Nobar Film', icon: Film },
  { id: 'raffle', label: 'Kocok Arisan', icon: Shuffle },
  { id: 'challenge', label: 'Tantangan', icon: Quote },
];

export function FamilyFunHub({ uid }: FamilyFunHubProps) {
  const [activeTab, setActiveTab] = useState<FunSubTab>('wheel');

  return (
    <section className="space-y-5">
      <div className="bg-surface border border-line rounded-xl p-2">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
          {FUN_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center justify-center gap-2 px-3 py-2.5 min-h-[42px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-brand text-white shadow-xs'
                    : 'text-ink-muted hover:text-ink hover:bg-surface-muted'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-surface border border-line rounded-xl p-4 sm:p-6">
        {activeTab === 'wheel' && <SpinWheelPanel uid={uid} />}
        {activeTab === 'games' && <FamilyMiniGamesPanel uid={uid} />}
        {activeTab === 'ambient' && <AmbientSoundboardPanel />}
        {activeTab === 'movie' && <MovieNightPanel uid={uid} />}
        {activeTab === 'raffle' && <RaffleArisanSpinnerPanel uid={uid} />}
        {activeTab === 'challenge' && <DailyChallengeQuoteCard uid={uid} />}
      </div>
    </section>
  );
}
