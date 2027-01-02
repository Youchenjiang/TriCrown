/**
 * Dialog - Card over a dimmed screen
 */

import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { COLORS, MAX_READING_SCALE } from '../ui/theme';
import { useIsLow, useIsVeryLow } from '../ui/gameLayout';
import { IconButton } from './IconButton';

interface DialogProps {
  title: string;
  /** One step back instead of closing it */
  onBack?: () => void;
  /** Small, beside the title */
  aside?: React.ReactNode;
  onClose: () => void;
  footer: React.ReactNode;
  /** Shown first, all over the screen, in place of the card */
  cover?: React.ReactNode;
  children?: React.ReactNode;
}

export const Dialog: React.FC<DialogProps> = ({
  title,
  onBack,
  aside,
  onClose,
  footer,
  cover,
  children,
}) => {
  const isLow = useIsLow();
  const isVeryLow = useIsVeryLow();
  return (
    <Modal
      transparent
      visible
      animationType="fade"
      onRequestClose={onBack ?? onClose}
      statusBarTranslucent
    >
      <View style={[styles.backdrop, isVeryLow && styles.lowBackdrop]}>
        {cover ?? (
          <View
            style={[styles.card, isLow && styles.lowCard, isVeryLow && styles.wholeCard]}
            accessibilityViewIsModal
          >
            <View style={[styles.main, isLow && styles.lowMain]}>
              <View style={(!!onBack || !!aside) && styles.top}>
                {onBack && <IconButton icon="previous" label={t.common.back} onPress={onBack} />}
                <Text
                  maxFontSizeMultiplier={MAX_READING_SCALE}
                  accessibilityRole="header"
                  style={[styles.title, (!!onBack || !!aside) && styles.topTitle]}
                >
                  {title}
                </Text>
                {aside}
              </View>
              {children && <ScrollView style={styles.body}>{children}</ScrollView>}
            </View>
            <View style={[styles.footer, isLow && styles.lowFooter]}>{footer}</View>
          </View>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: 'rgba(38, 26, 14, 0.6)',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '88%',
    padding: 20,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
  },
  title: { fontSize: 24, fontWeight: 'bold', color: COLORS.text, textAlign: 'center' },
  // The arrow stands in the margin, so that the title begins where the rest does
  top: { flexDirection: 'row', alignItems: 'center', marginVertical: -6, marginLeft: -12 },
  topTitle: { flex: 1, textAlign: 'left' },
  body: { flexGrow: 0, flexShrink: 1, marginTop: 12 },
  main: { flexShrink: 1 },
  footer: { marginTop: 16, gap: 10 },
  // On a phone that lies on its side, the buttons stand beside the words
  lowCard: { flexDirection: 'row', maxWidth: 640, maxHeight: '92%', gap: 20 },
  // Nothing of the height is given away where there is hardly any
  lowBackdrop: { padding: 8 },
  wholeCard: { maxHeight: '100%', paddingVertical: 12 },
  lowMain: { flex: 1 },
  lowFooter: { width: 170, marginTop: 0, justifyContent: 'center' },
});
