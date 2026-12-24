// The situations of the authors, copied from the folder of knowledge without a change.
import { readFileSync } from 'node:fs'
const read = (name) => JSON.parse(readFileSync(new URL(name + '.json', import.meta.url), 'utf8'))

export const TRAINING = [read('training-situations'), read('training-situations-control')]
export const FOOD = [read('food-recovery-situations'), read('food-recovery-situations-control')]
// Written by a third person before the cards were read. `trainer` holds words only; the best or an
// acceptable card as this person graded it after the corrections.
export const CHECKED = [...read('check-situations'), ...read('check-situations-after')]
export const GRADED = {
  ...{ n01: 'training-harder-push-up', n02: 'training-pullup-singles', n03: 'food-gain-too-fast' },
  ...{ n04: 'food-gain-low-appetite', n05: 'training-add-rep', n06: 'recovery-cycle-weight' },
  ...{ n07: 'recovery-empty-and-underfed', n08: 'food-no-diet-under18' },
  ...{
    n09: 'training-push-up-five-to-fifteen',
    n10: 'recovery-pregnancy-walk',
    n11: 'recovery-pain-knee',
  },
  ...{ n12: 'recovery-pain-strong', n13: 'recovery-pain-chest', n14: 'recovery-pain-shoulder' },
  ...{ n15: 'recovery-pain-wrist', n16: 'food-no-diet-pregnancy', n17: 'recovery-after-illness' },
  ...{ n18: 'recovery-fever', n20: 'training-rest-three-minutes', n21: 'training-add-set' },
  ...{
    n22: 'training-push-up-five-to-fifteen',
    n23: 'recovery-heavy-periods',
    n24: 'food-weekend-above',
  },
  ...{ n25: 'food-day-above-norm', n26: 'food-no-loss-now', n27: 'food-food-fear' },
  ...{ n28: 'recovery-illness-start', n29: 'recovery-run-start', n30: 'training-hold-stalled' },
  ...{ p01: 'food-ramadan-training', p02: 'recovery-pregnancy-pain', p03: 'food-no-diet-under18' },
  ...{ p04: 'recovery-illness-start', p05: 'training-hold-stalled', p06: 'food-below-norm' },
  ...{ p07: 'training-add-weight', p08: 'training-add-rep', p09: 'recovery-pain-hip' },
  ...{ p10: 'training-add-rep', p11: 'training-back-after-two-weeks', p12: 'food-no-loss-now' },
}
