/**
 * The computers of every level, the master among them
 * Pure TypeScript - NO React dependencies
 */

import type { AnyLevel, ThinkingOptions } from '../types';
import { chooseAction as chooseBelowMaster } from './computer';
import type { XiangqiAction, XiangqiState } from './engine';
import { thinkAsMaster } from './master';

export const chooseAction = (
  view: XiangqiState,
  player: number,
  level: AnyLevel,
  options: ThinkingOptions
): XiangqiAction =>
  level === 'master'
    ? thinkAsMaster(view, player, options).action
    : chooseBelowMaster(view, player, level, options);
