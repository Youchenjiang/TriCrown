/**
 * Select - The browser's own list, for choices that do not fit beside each other on a phone
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../ui/theme';

interface SelectProps {
  label: string;
  value: string;
  choices: { id: string; name: string }[];
  /** Shown when the value is none of them */
  placeholder?: string;
  onChange: (id: string) => void;
}

export const Select: React.FC<SelectProps> = ({ label, value, choices, placeholder, onChange }) => (
  <View style={styles.row}>
    <Text style={styles.label}>{label}</Text>
    <select
      aria-label={label}
      value={value}
      onChange={event => event.target.value !== '' && onChange(event.target.value)}
      style={LIST}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {choices.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </select>
  </View>
);

/** What a field of the browser looks like here */
export const FONT =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
export const LIST = {
  minHeight: 46,
  minWidth: 120,
  padding: '0 10px',
  borderRadius: 12,
  border: `1px solid ${COLORS.line}`,
  backgroundColor: COLORS.surface,
  color: COLORS.text,
  fontFamily: FONT,
  fontSize: 16,
  boxSizing: 'border-box' as const,
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 16, color: COLORS.textMuted },
});
