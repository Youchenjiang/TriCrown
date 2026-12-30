/**
 * StartButtons - Start, or go on with an unfinished game; a new one asks before it takes its place.
 * Somebody who has just chosen other players wants a new game, so that button comes first then.
 */

import React, { useState } from 'react';
import { t } from '../i18n';
import { Button } from './Button';
import { RestartDialog } from './RestartDialog';

interface StartButtonsProps {
  isUnfinished: boolean;
  /** The choices on this page are not those of the unfinished game */
  isChanged: boolean;
  /** Only computers sit at the table, so that nobody here plays */
  isWatching: boolean;
  onStart: () => void;
  onContinue: () => void;
}

export const StartButtons: React.FC<StartButtonsProps> = ({
  isUnfinished,
  isChanged,
  isWatching,
  onStart,
  onContinue,
}) => {
  const [askRestart, setAskRestart] = useState(false);
  const watch = isWatching ? t.seats.watch : null;
  if (!isUnfinished)
    return <Button kind="primary" label={watch ?? t.common.start} onPress={onStart} />;
  const goOn = { label: t.common.goOn, onPress: onContinue };
  // Going on with a game among computers is watching too, so there the new one is just that
  const startNew = {
    label: (isChanged && watch) || t.seats.newGame,
    onPress: () => setAskRestart(true),
  };
  const [first, second] = isChanged ? [startNew, goOn] : [goOn, startNew];
  return (
    <>
      <Button kind="primary" {...first} />
      <Button {...second} />
      {askRestart && <RestartDialog onConfirm={onStart} onCancel={() => setAskRestart(false)} />}
    </>
  );
};
