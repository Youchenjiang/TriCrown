/**
 * ComputerIcon - Who a computer is, beside its name: the animal, or else how strong it is
 */

import React from 'react';
import type { Animal, AnyLevel } from '../games/types';
import { isAnimalLevel } from '../store/animals';
import { AnimalPicture } from './AnimalPicture';
import { Icon } from './IconButton';
import { BOT_ICONS } from './SeatView';

/** Animals are drawn in more detail, and there is less of them in their square */
const ANIMAL_PART = 1.4;

interface ComputerIconProps {
  level: AnyLevel;
  animal?: Animal;
  size: number;
  /** Only for the ones that are no animals */
  color?: string;
}

export const ComputerIcon: React.FC<ComputerIconProps> = ({ level, animal, size, color }) =>
  animal && isAnimalLevel(level) ? (
    <AnimalPicture animal={animal} level={level} size={Math.round(size * ANIMAL_PART)} />
  ) : (
    <Icon name={BOT_ICONS[level]} size={size} color={color} />
  );
