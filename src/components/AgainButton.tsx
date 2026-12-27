/**
 * AgainButton - Another game with the same players. With other phones it waits for all of them.
 */

import React from 'react';
import { Button } from './Button';

interface AgainButtonProps {
  onPress: () => void;
  /** Asked for already, and somebody else has not */
  isWaiting: boolean;
}

export const AgainButton: React.FC<AgainButtonProps> = ({ onPress, isWaiting }) => (
  <Button
    kind="primary"
    label={isWaiting ? '等對手…' : '再來一局'}
    disabled={isWaiting}
    onPress={onPress}
  />
);
