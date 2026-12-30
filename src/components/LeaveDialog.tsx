/**
 * LeaveDialog - Before leaving a game with other phones, and after the others have left it
 */

import React from 'react';
import { t } from '../i18n';
import { Button } from './Button';
import { Dialog } from './Dialog';

interface LeaveDialogProps {
  /** Who is gone, by name */
  missing: string;
  /** The others are gone, so there is nothing to stay for */
  isOver: boolean;
  /** Somebody lost the connection and has not found the way back */
  isLost?: boolean;
  onLeave: () => void;
  onStay: () => void;
  /** Go on against the computer; left out where that is not possible */
  onComputer?: () => void;
}

export const LeaveDialog: React.FC<LeaveDialogProps> = ({
  missing,
  isOver,
  isLost = false,
  onLeave,
  onStay,
  onComputer,
}) => (
  <Dialog
    title={isOver ? t.room.left(missing) : isLost ? t.room.notBack(missing) : t.room.leaveTitle}
    onClose={isOver ? onLeave : onStay}
    footer={
      <>
        {!isOver && (
          <Button kind="primary" label={isLost ? t.room.wait : t.room.stay} onPress={onStay} />
        )}
        {onComputer && (
          <Button
            kind={isOver ? 'primary' : 'quiet'}
            label={t.room.letComputerPlay}
            onPress={onComputer}
          />
        )}
        <Button label={isOver ? t.common.menu : t.room.leave} onPress={onLeave} />
      </>
    }
  />
);
