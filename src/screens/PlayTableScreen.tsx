/**
 * PlayTableScreen - Who plays the next round of a game that plugs in
 */

import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { t } from '../i18n';
import type { AnyGame } from '../games';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { PlayMoreDialog } from '../components/PlayMoreDialog';
import { SeatsLayout } from '../components/SeatsLayout';
import { StartButtons } from '../components/StartButtons';
import { NO_RECORD, isPlayUnfinished, playRecordKey, useBoardGames } from '../store/boardGames';
import { seatsAtTable, variantAtTable } from '../store/play';
import { isSolo, isWatched, needsRoom, playersAt } from '../store/seats';
import { describeRecord } from '../ui/labels';
import { COLORS, MAX_READING_SCALE } from '../ui/theme';
import { useLearned } from '../ui/useLearned';

interface PlayTableScreenProps {
  game: AnyGame;
  onHome: () => void;
  onPlay: () => void;
  /** Wait for people on other phones first */
  onWait: () => void;
}

export const PlayTableScreen: React.FC<PlayTableScreenProps> = ({
  game,
  onHome,
  onPlay,
  onWait,
}) => {
  const { owns, setOwn, others: allOthers, setOther, plays, records, start } = useBoardGames();
  const { variants, setVariant, swapOthers, animals } = useBoardGames();
  useLearned(game.id);
  const [showCorner, setShowCorner] = useState(false);
  const own = owns[game.id] ?? 'you';
  const others = seatsAtTable(game, allOthers[game.id]);
  const seats = playersAt(others, own);
  const play = plays[game.id];
  const variant = variantAtTable(game, variants[game.id]);
  // A game from before the usual board was another one is not a changed choice
  const isOtherBoard = !!play && !!variants[game.id] && game.variantOf?.(play.state) !== variant;
  const isChanged = !!play && (play.seats.join() !== seats.join() || isOtherBoard);
  const record = isSolo(seats)
    ? describeRecord(records[playRecordKey(game.id, others)] ?? NO_RECORD)
    : undefined;
  const cornerText = variant ? t.common.more : record ? t.record.title : null;
  const closeCorner = () => setShowCorner(false);

  return (
    <>
      <SeatsLayout
        title={game.name}
        own={own}
        onOwnChange={seat => setOwn(game.id, seat)}
        others={others}
        animals={animals[game.id]}
        canBeEmpty={game.playerCounts.includes(2)}
        hasMaster={game.hasMaster}
        onChange={(index, seat) => setOther(game.id, index, seat)}
        onSwap={() => swapOthers(game.id)}
        onHome={onHome}
        corner={
          cornerText
            ? { text: cornerText, spoken: cornerText, onPress: () => setShowCorner(true) }
            : undefined
        }
      >
        {needsRoom(others) ? (
          // A game with other phones leaves the unfinished one alone
          <Button kind="primary" label={t.common.start} onPress={onWait} />
        ) : (
          <StartButtons
            isUnfinished={isPlayUnfinished(play)}
            isChanged={isChanged}
            isWatching={isWatched(seats)}
            onStart={() => {
              start(game.id);
              onPlay();
            }}
            onContinue={onPlay}
          />
        )}
      </SeatsLayout>
      {showCorner && game.variants && variant && (
        <PlayMoreDialog
          variants={game.variants}
          variant={variant}
          onChoose={id => setVariant(game.id, id)}
          record={record}
          onClose={closeCorner}
        />
      )}
      {showCorner && !variant && (
        <Dialog
          title={t.record.title}
          onClose={closeCorner}
          footer={<Button kind="primary" label={t.common.ok} onPress={closeCorner} />}
        >
          <Text maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.record}>
            {record}
          </Text>
        </Dialog>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  record: { fontSize: 18, textAlign: 'center', color: COLORS.text },
});
