/**
 * AgainButton - Another game with the same players. With other phones it waits for all of them.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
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

/** The same in a row of icons, while the computers play on without the person */
export const SmallAgainButton: React.FC<{ onPress: () => void }> = ({ onPress }) => (
  <Button kind="primary" label="再來一局" onPress={onPress} style={styles.small} />
);

const styles = StyleSheet.create({
  small: { minHeight: 38, paddingHorizontal: 9, marginHorizontal: 4 },
});
