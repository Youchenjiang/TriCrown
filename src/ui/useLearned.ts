/**
 * Gets what the master of a game learned, for a screen of that game, and says when it is there
 */

import { useEffect, useState } from 'react';
import { hasLearned, learn } from '../games/learning';

export function useLearned(gameId: string): boolean {
  const [, setCount] = useState(0);
  useEffect(() => {
    if (hasLearned(gameId)) return;
    let isLeft = false;
    learn(gameId).then(works => works && !isLeft && setCount(count => count + 1));
    return () => {
      isLeft = true;
    };
  }, [gameId]);
  return hasLearned(gameId);
}
