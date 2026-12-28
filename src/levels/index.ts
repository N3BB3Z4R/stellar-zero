import type { Level } from '../sim/types.ts';
import { w1l1, w1l2, w1l3 } from './w1.ts';
import { w2l1, w2l2, w2l3 } from './w2.ts';
import { w3l1, w3l2, w3l3 } from './w3.ts';
import { w4l1, w4l2, w4l3 } from './w4.ts';
import { w5l1, w5l2, w5l3 } from './w5.ts';
import { w6l1, w6l2, w6l3 } from './w6.ts';
import { w7l1, w7l2, w7l3 } from './w7.ts';
export const LEVELS: (() => Level)[] = [w1l1, w1l2, w1l3, w2l1, w2l2, w2l3, w3l1, w3l2, w3l3, w4l1, w4l2, w4l3, w5l1, w5l2, w5l3, w6l1, w6l2, w6l3, w7l1, w7l2, w7l3];
