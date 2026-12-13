import { useCallback, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useGame } from '@/hooks/useGame';
import { GameProgress } from '@/games/shared/GameProgress';
import { GameWaiting } from '@/games/shared/GameWaiting';
import { useGameResults } from '@/games/shared/useGameResults';
import { useNameTable } from '@/games/shared/useNameTable';
import { useTurnEffects } from '@/games/shared/useTurnEffects';
import type { FixyInsert, FixyPlayerState, FixyResultStory } from '@shared/games/fixy';
import { FixyEditor } from './FixyEditor';
import { FixyReveal } from './FixyReveal';
import { FixyResults } from './FixyResults';

/** Fixy Raconteur: writing turns, then the shared replay, then the copyable results. */
export default function FixyGame() {
  const { t } = useTranslation('game-fixy');
  const { gameState, playerInfo, sendGameMessage } = useGame();
  const player = playerInfo as FixyPlayerState | null;
  const nameTable = useNameTable();
  const { results: stories } = useGameResults<FixyResultStory>('fixy:result');

  useTurnEffects(player?.state);

  const state = player?.state ?? '';
  const icons = gameState?.icons ?? {};
  const isDone = player ? icons[player.id] === 'check' : false;

  const submit = useCallback(
    (inserts: FixyInsert[]) => sendGameMessage('fixy:submit', { inserts }),
    [sendGameMessage],
  );
  const toggleDone = () => {
    if (player) sendGameMessage('fixy:done', icons[player.id] !== 'check');
  };

  let body: ReactNode;
  if (gameState?.fixyReveal) {
    body = (
      <FixyReveal
        reveal={gameState.fixyReveal}
        nameTable={nameTable}
        myId={player?.id ?? ''}
        onPlay={() => sendGameMessage('fixy:play', null)}
        onFinish={() => sendGameMessage('fixy:finish', null)}
      />
    );
  } else if (state === 'EDITING' && player?.segments) {
    body = (
      <FixyEditor
        // A fresh editor for every turn, so no draft carries over between stories.
        key={`${player.round}`}
        segments={player.segments}
        round={player.round ?? 0}
        numRounds={player.numRounds ?? 1}
        deadline={player.deadline ?? 0}
        serverNow={player.serverNow ?? Date.now()}
        charLimit={player.charLimit ?? 500}
        wordLimit={player.wordLimit ?? 0}
        onSubmit={submit}
      />
    );
  } else if (state === 'WAITING') {
    body = <GameWaiting message={player?.submitted ? t('waiting') : t('sittingOut')} />;
  } else if (gameState?.isComplete) {
    body = (
      <FixyResults
        stories={stories}
        nameTable={nameTable}
        isPlayer={state === 'READING'}
        isDone={isDone}
        onToggleDone={toggleDone}
      />
    );
  } else {
    body = <GameWaiting message={t('beingWritten')} />;
  }

  return (
    <div>
      {body}
      {gameState && !gameState.isComplete && !gameState.fixyReveal && (
        <GameProgress className="lg:hidden" progress={gameState.progress ?? 0} />
      )}
    </div>
  );
}
