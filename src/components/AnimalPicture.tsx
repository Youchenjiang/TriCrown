/**
 * AnimalPicture - A strong computer: an animal, which is grander as a master
 */

import React from 'react';
import { Image, ImageSourcePropType } from 'react-native';
import type { Animal } from '../games/types';
import type { AnimalLevel } from '../store/animals';

/** The masters have a round ground and a gold rim of their own; the others stand on any ground */
const PICTURES: Record<Animal, Record<AnimalLevel, ImageSourcePropType>> = {
  tiger: {
    hard: require('../../assets/animals/tiger-hard.png'),
    master: require('../../assets/animals/tiger-master.png'),
  },
  fox: {
    hard: require('../../assets/animals/fox-hard.png'),
    master: require('../../assets/animals/fox-master.png'),
  },
  croc: {
    hard: require('../../assets/animals/croc-hard.png'),
    master: require('../../assets/animals/croc-master.png'),
  },
  turtle: {
    hard: require('../../assets/animals/turtle-hard.png'),
    master: require('../../assets/animals/turtle-master.png'),
  },
};

interface AnimalPictureProps {
  animal: Animal;
  level: AnimalLevel;
  size: number;
}

export const AnimalPicture: React.FC<AnimalPictureProps> = ({ animal, level, size }) => (
  <Image
    testID={`animal-${animal}-${level}`}
    source={PICTURES[animal][level]}
    fadeDuration={0}
    style={{ width: size, height: size }}
  />
);
