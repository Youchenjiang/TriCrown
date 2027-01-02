/**
 * The computers of every level, the master among them
 * Pure TypeScript - NO React dependencies
 */

import type { AnyLevel, ThinkingOptions } from '../types';
import { chooseAction as chooseBelowMaster } from './computer';
import type { ArmyAction, ArmyState } from './engine';
import { thinkAsMaster } from './master';

export const chooseAction = (
  view: ArmyState,
  player: number,
  level: AnyLevel,
  options: ThinkingOptions
): ArmyAction =>
  level === 'master'
    ? thinkAsMaster(view, player, options)
    : chooseBelowMaster(view, player, level, options);
