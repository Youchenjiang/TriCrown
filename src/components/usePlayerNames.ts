import { useMemo } from 'react';
import { useOnlineStore } from '../store/onlineStore';
import type { Player } from '../store/seats';
import { getPlayerNames } from '../ui/labels';

/** What to call each player of the game on the screen, with other phones or without */
export function usePlayerNames(seats: Player[], isApart: boolean): string[] {
  const phones = useOnlineStore(online => online.phones);
  return useMemo(() => getPlayerNames(seats, isApart ? phones : []), [seats, isApart, phones]);
}
