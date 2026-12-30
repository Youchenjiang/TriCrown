/**
 * PlayDetail - More about one player, from the game itself
 */

import React from 'react';
import { t } from '../i18n';
import type { AnyGame } from '../games';
import { Player, isComputer } from '../store/seats';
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

const describeSeat = (game: AnyGame, state: unknown, player: number, seat: Player) =>
  (isComputer(seat) && game.describeComputer?.(state, player, seat)) || undefined;

/** Everybody's card above the board */
export const cardsOf = (
  game: AnyGame,
  state: unknown,
  names: string[],
  seats: Player[],
  acting: number[],
  onShow: (player: number) => void
) =>
  names.map((name, player) => ({
    ...game.describePlayer(state, player),
    name,
    habit: describeSeat(game, state, player, seats[player]),
    isTurn: acting.includes(player),
    isOut: game.engine.isOut(state, player),
    hint: t.common.seeMore,
    onPress: game.PlayerDetail && (() => onShow(player)),
  }));
