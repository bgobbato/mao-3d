import { dequervain } from './dequervain';
import { trigger } from './trigger';
import { tenosynovitis } from './tenosynovitis';
import { scaphoid } from './scaphoid';
import { radius } from './radius';
import { rhizarthrosis } from './rhizarthrosis';
import { mallet } from './mallet';
import { laceration } from './laceration';
import { ganglion } from './ganglion';
import type { Pathology } from './types';

export const HAND_PATHOLOGIES: Pathology[] = [dequervain, trigger, tenosynovitis, scaphoid, radius, rhizarthrosis, mallet, laceration, ganglion];
