/**
 * PlayDetail - More about one player, from the game itself
 */

import React from 'react';
import { t } from '../i18n';
import type { AnyGame } from '../games';
import type { Play } from '../store/play';
import { isAnimalLevel } from '../store/animals';
import type { Player } from '../store/seats';
import { factionName } from '../ui/labels';
import { Button } from './Button';
import { Dialog } from './Dialog';

interface PlayDetailProps {
  game: AnyGame;
  state: unknown;
  player: number;
  name: string;
  onClose: () => void;
}

export const PlayDetail: React.FC<PlayDetailProps> = ({ game, state, player, name, onClose }) => {
  const { PlayerDetail } = game;
  const { color } = game.describePlayer(state, player);
  if (!PlayerDetail) return null;
  return (
    <Dialog
      title={color ? factionName(color) : name}
      onClose={onClose}
      footer={<Button kind="primary" label={t.common.ok} onPress={onClose} />}
    >
      <PlayerDetail state={state} player={player} />
    </Dialog>
  );
};

/** Everybody's card above the board */
export const cardsOf = (
  game: AnyGame,
  state: unknown,
  names: string[],
  seats: Player[],
  acting: number[],
  onShow: (player: number) => void,
  characters: Play['characters'] = []
) =>
  names.map((name, player) => ({
    ...game.describePlayer(state, player),
    name,
    animal: isAnimalLevel(seats[player]) ? characters[player]?.animal : undefined,
    isTurn: acting.includes(player),
    isOut: game.engine.isOut(state, player),
    hint: t.common.seeMore,
    onPress: game.PlayerDetail && (() => onShow(player)),
  }));
