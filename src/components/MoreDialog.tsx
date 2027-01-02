/**
 * MoreDialog - What few people change: teamed-up computers, cheat mode, and the record so far
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { FactionColor } from '../core/types';
import {
  NO_GAMES,
  SIDE_COLORS,
  fitCheat,
  modeFor,
  recordKey,
  useGameStore,
} from '../store/gameStore';
import { canTeamUp, isSolo, playersAt } from '../store/seats';
import { describeRecord } from '../ui/labels';
import { COLORS, MAX_READING_SCALE } from '../ui/theme';
import { Button } from './Button';
import { ChoiceRow, onOrOff } from './ChoiceRow';
import { Dialog } from './Dialog';

export const MoreDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { others, teamsUp, setTeamsUp, records } = useGameStore();
  const { cheats, setCheats, cheat, setCheat } = useGameStore();
  const mode = modeFor(others);
  const hasTeamChoice = canTeamUp(others);
  const isAlone = isSolo(playersAt(others));
  const { color, order } = fitCheat(cheat, mode);
  const isCounted = isAlone && !cheats;

  return (
    <Dialog
      title={t.common.more}
      onClose={onClose}
      footer={<Button kind="primary" label={t.common.done} onPress={onClose} />}
    >
      <View style={styles.rows}>
        {hasTeamChoice && (
          <ChoiceRow
            label={t.darkChess.teamUp}
            value={teamsUp ? 'on' : 'off'}
            onChange={value => setTeamsUp(value === 'on')}
            choices={onOrOff()}
          />
        )}
        <ChoiceRow
          label={t.darkChess.cheat}
          value={cheats ? 'on' : 'off'}
          onChange={value => setCheats(value === 'on')}
          choices={onOrOff()}
        />
        {cheats && (
          <>
            <ChoiceRow<FactionColor | 'any'>
              label={t.darkChess.yourSide}
              value={color ?? 'any'}
              onChange={value =>
                setCheat({ ...cheat, color: value === 'any' ? null : value, order })
              }
              choices={[
                { value: 'any', label: t.darkChess.anySide },
                ...SIDE_COLORS[mode.id].map(side => ({
                  value: side,
                  label: t.sides.short[side],
                })),
              ]}
            />
            <ChoiceRow
              label={t.darkChess.yourOrder}
              value={String(order)}
              onChange={value => setCheat({ ...cheat, color, order: Number(value) })}
              choices={t.darkChess.order.slice(0, mode.playerCount).map((label, i) => ({
                value: String(i),
                label,
              }))}
            />
            <ChoiceRow
              label={isAlone ? t.darkChess.youPeek : t.darkChess.allPeek}
              value={cheat.peeks ? 'on' : 'off'}
              onChange={value => setCheat({ ...cheat, peeks: value === 'on' })}
              choices={onOrOff()}
            />
            <ChoiceRow
              label={t.darkChess.computerPeeks}
              value={cheat.computerPeeks ? 'on' : 'off'}
              onChange={value => setCheat({ ...cheat, computerPeeks: value === 'on' })}
              choices={onOrOff()}
            />
          </>
        )}
        <Text maxFontSizeMultiplier={MAX_READING_SCALE} testID="record" style={styles.note}>
          {isCounted
            ? describeRecord(
                records[recordKey(mode.id, others, hasTeamChoice && teamsUp)] ?? NO_GAMES
              )
            : t.record.notCounted}
        </Text>
      </View>
    </Dialog>
  );
};

const styles = StyleSheet.create({
  rows: { gap: 12 },
  note: { fontSize: 15, lineHeight: 22, textAlign: 'center', color: COLORS.textMuted },
});
