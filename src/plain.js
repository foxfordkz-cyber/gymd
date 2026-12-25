// Kazakh is often typed on a Russian keyboard. One letter stays one letter, so places in the text are the same.
const PLAIN = { ә: 'а', ғ: 'г', қ: 'к', ң: 'н', ө: 'о', ұ: 'у', ү: 'у', һ: 'х', і: 'и', ё: 'е' }
export const plain = (text) => text.toLowerCase().replace(/[әғқңөұүһіё]/g, (letter) => PLAIN[letter])
