/// <reference lib="dom" />
/**
 * ProgramEditor - Paste a program, begin with an example, or get what an AI needs to write one
 */

import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { EXAMPLES } from '../../bots/examples';
import { guideFor } from '../../bots/guide';
import type { OpenGame } from '../../bots/openGame';
import type { Mistake } from '../../bots/sandbox/messages';
import { Button } from '../../components/Button';
import { useOwnComputer } from '../../store/ownComputer';
import { COLORS } from '../../ui/theme';
import { Select } from './Select';

const COPIED_MS = 2500;

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Some browsers only allow it the old way
    const area = document.createElement('textarea');
    area.value = text;
    document.body.append(area);
    area.select();
    const isCopied = document.execCommand('copy');
    area.remove();
    return isCopied;
  }
}

const CopyButton: React.FC<{ label: string; getText: () => string }> = ({ label, getText }) => {
  const [said, setSaid] = useState<string | null>(null);
  useEffect(() => {
    if (said === null) return;
    const timer = setTimeout(() => setSaid(null), COPIED_MS);
    return () => clearTimeout(timer);
  }, [said]);
  const press = async () =>
    setSaid((await copy(getText())) ? '複製好了，貼給任何 AI' : '這個瀏覽器不能複製');
  return <Button label={said ?? label} onPress={press} />;
};

/** Everything an AI needs to put a program right, without having seen it before */
const describeMistake = (guide: string, code: string, { line, message, turn }: Mistake) =>
  [
    guide,
    '## 現在的程式',
    '```js',
    code,
    '```',
    '## 出錯了',
    (line ? `第 ${line} 行：` : '') + message,
    ...(turn ? ['當時的 turn：', JSON.stringify(turn)] : []),
    '請修好，給我完整的程式碼。',
  ].join('\n');

interface ProgramEditorProps {
  game: OpenGame;
  players: number;
  mistake: Mistake | null;
}

export const ProgramEditor: React.FC<ProgramEditorProps> = ({ game, players, mistake }) => {
  const { code, change } = useOwnComputer();
  const numbers = useRef<HTMLDivElement>(null);

  return (
    <View style={styles.editor}>
      <Select
        label="範例"
        value={EXAMPLES.find(known => known.code === code)?.id ?? ''}
        choices={EXAMPLES}
        placeholder="選一個"
        onChange={id => change({ code: EXAMPLES.find(known => known.id === id)!.code })}
      />
      <div style={BOX}>
        <div ref={numbers} aria-hidden style={NUMBERS}>
          {code.split('\n').map((_, i) => (
            <div key={i} style={i + 1 === mistake?.line ? WRONG_NUMBER : undefined}>
              {i + 1}
            </div>
          ))}
        </div>
        <textarea
          aria-label="程式碼"
          placeholder="貼上程式"
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          value={code}
          onChange={event => change({ code: event.target.value })}
          onScroll={({ currentTarget }) => {
            if (numbers.current) numbers.current.scrollTop = currentTarget.scrollTop;
          }}
          style={CODE}
        />
      </div>
      {mistake && (
        <View accessibilityRole="alert" style={styles.mistake}>
          <Text style={styles.wrong}>
            {(mistake.line ? `第 ${mistake.line} 行：` : '') + mistake.message}
          </Text>
          {code.trim() !== '' && (
            <CopyButton
              label="複製錯誤，請 AI 修"
              getText={() => describeMistake(guideFor(game, players), code, mistake)}
            />
          )}
        </View>
      )}
      <CopyButton label="不會寫？複製說明給 AI" getText={() => guideFor(game, players)} />
    </View>
  );
};

const FONT = {
  fontFamily: 'ui-monospace, Menlo, Consolas, "Noto Sans Mono CJK TC", monospace',
  // Below 16 a phone would zoom in on whoever types
  fontSize: 16,
  lineHeight: '23px',
};
const BOX: React.CSSProperties = {
  display: 'flex',
  height: 260,
  overflow: 'hidden',
  borderRadius: 12,
  border: `1px solid ${COLORS.line}`,
  backgroundColor: COLORS.surface,
};
const NUMBERS: React.CSSProperties = {
  ...FONT,
  width: 40,
  flex: 'none',
  boxSizing: 'border-box',
  padding: '10px 8px 10px 0',
  overflow: 'hidden',
  textAlign: 'right',
  color: COLORS.textMuted,
};
const WRONG_NUMBER: React.CSSProperties = {
  color: COLORS.accentText,
  backgroundColor: COLORS.warning,
  borderRadius: 4,
  paddingRight: 3,
  marginRight: -3,
};
const CODE: React.CSSProperties = {
  ...FONT,
  flex: 1,
  minWidth: 0,
  boxSizing: 'border-box',
  padding: '10px 8px',
  border: 0,
  outlineOffset: -3,
  resize: 'none',
  whiteSpace: 'pre',
  overflow: 'auto',
  userSelect: 'text',
  WebkitUserSelect: 'text',
  color: COLORS.text,
  backgroundColor: 'transparent',
};

const styles = StyleSheet.create({
  editor: { gap: 12 },
  mistake: {
    padding: 12,
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.warning,
    backgroundColor: COLORS.surface,
  },
  wrong: { fontSize: 16, lineHeight: 23, fontWeight: 'bold', color: COLORS.warning },
});
