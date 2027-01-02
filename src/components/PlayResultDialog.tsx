/**
 * PlayResultDialog - Who won a game that plugs in, why, and what to do next
 */

import React, { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions } from 'react-native';
import { t } from '../i18n';
import type { AnyGame } from '../games';
import type { Play } from '../store/play';
import type { Player } from '../store/seats';
import type { Tally } from '../store/scoreStore';
import type { Ending } from '../ui/endings';
import { COLORS, MAX_READING_SCALE, SHORT_SCREEN } from '../ui/theme';
import { AgainButton } from './AgainButton';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { EndingPicture, EndingScene } from './EndingScene';
import { ResultRows } from './ResultRows';

interface PlayResultDialogProps {
  game: AnyGame;
  state: unknown;
  ending: Ending;
  /** Act it out first; not for a game that was over before */
  playsScene: boolean;
  seats: Player[];
  characters?: Play['characters'];
  playerNames: string[];
  /** Games won and lost so far, this one included */
  tallies: Tally[] | null;
  /** Left out when there is nobody to play again with */
  onRematch?: () => void;
  /** Asked for another game, which starts once the others want it too */
  isWaiting?: boolean;
  onHome: () => void;
  onViewBoard: () => void;
}

export const PlayResultDialog: React.FC<PlayResultDialogProps> = ({
  game,
  state,
  ending,
  playsScene,
  seats,
  characters = [],
  playerNames,
  tallies,
  onRematch,
  isWaiting = false,
  onHome,
  onViewBoard,
}) => {
  const [isSceneOn, setIsSceneOn] = useState(playsScene);
  const endScene = () => setIsSceneOn(false);
  const isShort = useWindowDimensions().height < SHORT_SCREEN;
  const result = game.engine.result(state);
  if (!result) return null;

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
        {result.reason}
      </Text>
      <ResultRows
        rows={playerNames.map((name, player) => {
          const { color, text } = game.describePlayer(state, player);
          return {
            color,
            name,
            seat: seats[player],
            animal: characters[player]?.animal,
            text: game.engine.isOut(state, player) ? t.play.out : text,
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
