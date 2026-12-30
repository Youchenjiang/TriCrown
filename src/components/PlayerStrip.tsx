/**
 * PlayerStrip - Each player's side and pieces left in dark chess; a tap shows what a side took
 * and lost
 */

import React from 'react';
import { t } from '../i18n';
import { getCaptureLeader } from '../core/GameEngine';
import { Match } from '../core/types';
import type { Player } from '../store/seats';
import type { Tally } from '../store/scoreStore';
import { countPieces, getPlayerFaction, isCountNear } from '../ui/labels';
import { PlayerCards } from './PlayerCards';

interface PlayerStripProps {
  match: Match;
  playerNames: string[];
  seats: Player[];
  /** Games won and lost before this one */
  tallies?: Tally[] | null;
  /** A side's card was pressed */
  onShow: (factionId: string) => void;
}

export const PlayerStrip: React.FC<PlayerStripProps> = ({
  match,
  playerNames,
  seats,
  tallies,
  onShow,
}) => {
  // Captures only matter once they are about to be counted
  const leaderId = match.status !== 'ended' && isCountNear(match) ? getCaptureLeader(match) : null;
  return (
    <PlayerCards
      seats={seats}
      players={playerNames.map((name, playerIndex) => {
        const isTurn = match.status !== 'ended' && match.currentPlayerIndex === playerIndex;
        const faction = getPlayerFaction(match, playerIndex);
        const tally = tallies?.[playerIndex];
        if (!faction) return { color: null, name, text: '', isTurn, isOut: false, tally };
        const left = countPieces(match, faction.id);
        const leads = faction.id === leaderId;
        return {
          color: faction.color,
          name,
          text: t.play.left(left),
          spoken: [t.darkChess.leftSpoken(left), ...(leads ? [t.play.leads] : [])].join(
            t.marks.comma
          ),
          isTurn,
          isOut: !match.activeFactions.includes(faction.id),
          leads,
          tally,
          hint: t.darkChess.seePieces,
          onPress: () => onShow(faction.id),
        };
      })}
    />
  );
};
