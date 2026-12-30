/**
 * TableScreen - Who plays the next game of dark chess
 */

import React, { useState } from 'react';
import { t } from '../i18n';
import { Button } from '../components/Button';
import { MoreDialog } from '../components/MoreDialog';
import { SeatsLayout } from '../components/SeatsLayout';
import { StartButtons } from '../components/StartButtons';
import { hasNewChoices, isUnfinished, useGameStore } from '../store/gameStore';
import { canTeamUp, isComputer, needsRoom } from '../store/seats';
import { DARK_CHESS } from '../games';
import { useLearned } from '../ui/useLearned';

interface TableScreenProps {
  onHome: () => void;
  onPlay: () => void;
  /** Wait for somebody on another phone first */
  onWait: () => void;
}

export const TableScreen: React.FC<TableScreenProps> = ({ onHome, onPlay, onWait }) => {
  const game = useGameStore();
  const { own, setOwn, others, setOther, swapOthers, teamsUp, cheats, match, newMatch } = game;
  useLearned(DARK_CHESS);
  const [showMore, setShowMore] = useState(false);
  // What is on takes the place of the word, so nobody plays with it unknowingly
  const extras = [
    teamsUp && canTeamUp(others) && t.darkChess.teamedUp,
    cheats && t.darkChess.cheat,
  ].filter(Boolean);

  return (
    <>
      <SeatsLayout
        title={t.games.darkChess}
        own={own}
        onOwnChange={setOwn}
        others={others}
        canBeEmpty
        hasMaster
        onChange={setOther}
        onSwap={swapOthers}
        onHome={onHome}
        corner={
          own === 'you' && others.some(isComputer) && !needsRoom(others)
            ? {
                text: extras.join(t.marks.dot) || t.common.more,
                spoken: [t.common.more, ...extras].join(t.marks.comma),
                onPress: () => setShowMore(true),
              }
            : undefined
        }
      >
        {needsRoom(others) ? (
          // A game with another phone leaves the unfinished one alone
          <Button kind="primary" label={t.common.start} onPress={onWait} />
        ) : (
          <StartButtons
            isUnfinished={isUnfinished({ match })}
            isChanged={hasNewChoices(game)}
            isWatching={own !== 'you'}
            onStart={() => {
              newMatch();
              onPlay();
            }}
            onContinue={onPlay}
          />
        )}
      </SeatsLayout>
      {showMore && <MoreDialog onClose={() => setShowMore(false)} />}
    </>
  );
};
