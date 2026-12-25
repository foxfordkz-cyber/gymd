# The pet of one or two people

A kitten or a capybara that lives from two diaries: food, trainings, steps and sleep. One person can have it alone. The rules are in `src/pet.js`, the server part in `server/pet.js`, its messages in `src/reminders.js` and `server/petLines.js`.

Nothing in it is medical advice. What the pet feels is a picture of the own norm that Gymd already shows, see [calculations](weight.md) and [every number and its source](numbers.md).

## What it feels

Every person is measured only against the own norm, so gaining and losing weight are equally right. A body weight is never used. The last one is read only to see whether a saved norm is safe, as on the other screens. A norm that is too low to be safe never fills the bowl, and neither does a day below 1200 kcal, or 1500 for a man, whatever share of the norm it is.

| Need | Full | Falls |
| --- | --- | --- |
| `food` | 85 to 110 % of the calories | to nothing at 60 % and at 150 % |
| `light` | up to 110 % of the fat | half at 150 %, nothing at 200 %. Not judged below 60 % of the calories or 50 % of the fat |
| `power` | the training of the plan is done, made up or it is a day of rest, and protein from 90 % | a missed training, little protein |
| `energy` | steps from 90 % of the goal, sleep from 90 %, water from 90 % | steps to nothing at 0, sleep at 50 %, water to a half |

- A half is the mean of the last three days: today 1/2, yesterday 1/3, the day before 1/6. It has five steps.
- Until 21:00 of the own day today can only add. After that it is judged.
- What nobody wrote down is not judged. A pause for a leg that hurts takes the steps out.
- A meal with more than 60 % of the calories or the fat of a day, or a day over 110 %, makes the pet lie on its back until the evening. The next day it is over.
- `ill` needs `power` and `energy` at the lowest step for three days, so food alone never leads there. It lasts two days at most and comes with something that can be done today.
- `strong` grows over 14 days from the need `power`.

## How it grows

A **day together** is a day on which everybody wrote something: food, a training, sleep, water, steps typed by hand, or the scales. Only that it was written counts, not what. Steps that a phone sends alone do not count. Stages come at 3, 21 and 60 days together, things at 2, 3, 7, 21 and 60. Nothing is ever taken back.

- Who writes nothing for three days is not waited for, and the other half counts whole. With the first word it is half and half again. Nobody is told.
- **Rest**, 1 to 14 days, asked for by either person: needs stand still and the pet sends nothing.
- Three days without a word from anybody: it is on a visit. It comes back with the first word.
- Leaving needs no consent. Each keeps a copy with all its days, and nothing is exchanged any more. A pet that is removed can be brought back for 30 days, then it is deleted. Deleting an account deletes its half and its removed pets.

## What the other person sees

Whether something was written today, and the four needs of the pet in three steps. A need of two people is one step, and one more for every half that is fine (three or more of its five steps).

- One look leaves at least three of the six possible values of the other half open, whatever somebody writes into the own diary to find out. Watching day after day leaves at least two. `tests/pet.mjs` tries all of them.
- Somebody whose food is not judged looks like somebody who eats by the norm, whatever the own half of the other person is.
- With a perfect own half a need that is not full still tells that something is missing in the other half. That can not be hidden as long as both halves count.
- Dishes, "both have trained" and the common road appear only with the access to `meals`, `workouts` and `steps` that the other person has given.
- The face and the wish come from the own half. Well-being and pain are never read.

## Eating too little

- It is never lightness, and the pet is never glad about it. Too little is below 60 % of the own norm, and also below the least that the site offers to anybody who loses weight ([numbers](numbers.md)): 1200 kcal, 1500 for a man. Such a day fills half a bowl at most.
- Three finished days in a row below 60 %: for a week after the last such day food is not judged, and the own screen shows one calm sentence (`calm`). The other person sees nothing of it.
- `foodless` takes food out of the pet for one person, on the own phone only.

## Messages

One switch, one message a day at most and four a week, or every day when somebody wants that. At 18:00 the training of the plan, else a walk when steps are known and below half of the goal, two hours later the meals. Ten lines for each, none twice within 15 days. Three messages without a look at the pet are followed by a week of silence. The pet never repeats a reminder that is switched on anyway, and it never speaks about the weight, hunger, illness or another person.

## What is our own choice

The contract with the owner and the research behind it gave the needs, the limits of 85, 110, 60, 150 and 200 %, the weights of the three days, the stages and the limits for messages. Without a source of their own are:

- half of the mean and half of the worst part inside a need, steps weigh as much as sleep and water together;
- sleep is empty at 50 % of the goal, water takes away half at most, three meals fill the bowl of somebody without a norm;
- the border between a half that is fine and one that is not, and 60 % for a big meal;
- the days for the scarf, the takiya, the blanket and the bell;
- half a bowl for a day below 1200 or 1500 kcal, and 5 % below the norm where the norm itself is that low;
- five strokes, or two games and a stroke, lift the mood by one step for a day.
