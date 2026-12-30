/**
 * ResultDialog - Who won, why, and what to do next
 */

import React, { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions } from 'react-native';
import { t } from '../i18n';
import { Match } from '../core/types';
import type { Player } from '../store/seats';
import type { Tally } from '../store/scoreStore';
import type { Ending } from '../ui/endings';
import { countPieces, describeEndReason, getPlayerFaction } from '../ui/labels';
import { COLORS, MAX_READING_SCALE, SHORT_SCREEN } from '../ui/theme';
import { AgainButton } from './AgainButton';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { EndingPicture, EndingScene } from './EndingScene';
import { ResultRows } from './ResultRows';

interface ResultDialogProps {
  match: Match;
  ending: Ending;
  /** Act it out first; not for a game that was over before */
  playsScene: boolean;
  seats: Player[];
  playerNames: string[];
  /** Games won and lost so far, this one included */
  tallies: Tally[] | null;
  /** A cheat game, which stays off the record */
  isCheat: boolean;
  /** Left out when there is nobody to play again with */
  onRematch?: () => void;
  /** Asked for another game, which starts once the others want it too */
  isWaiting?: boolean;
  onHome: () => void;
  onViewBoard: () => void;
}

export const ResultDialog: React.FC<ResultDialogProps> = ({
  match,
  ending,
  playsScene,
  seats,
  playerNames,
  tallies,
  isCheat,
  onRematch,
  isWaiting = false,
  onHome,
  onViewBoard,
}) => {
  const [isSceneOn, setIsSceneOn] = useState(playsScene);
  const endScene = () => setIsSceneOn(false);
  const isShort = useWindowDimensions().height < SHORT_SCREEN;
  // Captures only decide a game that ran out of them
  const isCounted = match.endReason === 'most-captures' || match.endReason === 'draw';
  const statusOf = (factionId: string) =>
    match.activeFactions.includes(factionId)
      ? t.play.left(countPieces(match, factionId))
      : t.play.out;

  return (
    <Dialog
      title={ending.title}
      onClose={isSceneOn ? endScene : onViewBoard}
      cover={isSceneOn ? <EndingScene ending={ending} onDone={endScene} /> : undefined}
      footer={
        <>
          {onRematch && <AgainButton onPress={onRematch} isWaiting={isWaiting} />}
          <Button label={t.result.review} onPress={onViewBoard} />
          <Button label={t.common.menu} onPress={onHome} />
        </>
      }
    >
      {!isShort && <EndingPicture ending={ending} />}
      <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.reason}>
        {isCheat ? t.darkChess.cheatNotCounted(describeEndReason(match)) : describeEndReason(match)}
      </Text>
      <ResultRows
        rows={playerNames.map((name, player) => {
          const faction = getPlayerFaction(match, player);
          const seat = seats[player];
          if (!faction) return { name, seat, text: '' };
          const taken = t.darkChess.taken(match.capturedByFaction[faction.id].length);
          return {
            color: faction.color,
            name,
            seat,
            text: isCounted ? taken : statusOf(faction.id),
          };
        })}
        tallies={tallies}
        isShort={isShort}
      />
    </Dialog>
  );
};

const styles = StyleSheet.create({
  reason: { fontSize: 16, color: COLORS.textMuted, textAlign: 'center', marginBottom: 12 },
});
