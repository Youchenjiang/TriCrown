/**
 * PrivacyDialog - What the app does with people's data, for anyone who has no internet either.
 * public/privacy.html says the same at more length. A change to one has to change the other.
 */

import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { COLORS, MAX_READING_SCALE } from '../ui/theme';
import { Button } from './Button';
import { Dialog } from './Dialog';

const LINES = [
  '三人成棋不收集你的資料，也不會傳給開發者或任何公司。沒有帳號、廣告和追蹤。',
  '對局、戰績和設定只存在你的裝置裡，移除 App 就會刪掉。如果手機開了 Google 備份，系統可能會存一份到你自己的 Google 帳號。',
  '幾支手機一起玩時，會在同一個 Wi-Fi 裡直接互連，只交換座位和棋局，不經過伺服器。',
  '有問題可以到 github.com/Youchenjiang/TriCrown 的 Issues 留言。',
];

export const PrivacyDialog: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <Dialog
    title="隱私權政策"
    onClose={onClose}
    footer={<Button kind="primary" label="知道了" onPress={onClose} />}
  >
    {LINES.map(line => (
      <Text key={line} maxFontSizeMultiplier={MAX_READING_SCALE} style={styles.line}>
        {line}
      </Text>
    ))}
  </Dialog>
);

const styles = StyleSheet.create({
  line: { fontSize: 17, lineHeight: 26, marginBottom: 10, color: COLORS.text },
});
