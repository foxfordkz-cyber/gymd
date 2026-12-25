# How the camera reads a barcode

Chrome on Android has a reader of its own, `BarcodeDetector`. Safari on an iPhone keeps it switched off, up to version 27.2 ([table of browsers](https://caniuse.com/mdn-api_barcodedetector), looked up on 25 December 2026), and every browser on an iPhone uses the engine of Safari. Phones without Google services have a detector that knows no codes or only fails.

For all of them Gymd brings its own reader, `src/packReader.js`. It is asked for when the camera opens. Phones with a working detector do not use it. The service worker keeps a copy of it with the rest of the site, so that scanning works offline.

It takes three readers out of [@zxing/library](https://github.com/zxing-js/library) (Apache License 2.0, [notice](../public/notices.txt)): EAN-13 with UPC-A, EAN-8, and the 14 digits of a carton (ITF). The picture stays on the phone. A frame counts when two of its lines agree, or eight for a short code, and the same code has to be in two frames in a row.

## Measured

On the 360 photos of food codes that the [ZXing project](https://github.com/zxing/zxing/tree/master/core/src/test/resources/blackbox) uses for its own tests, many of them blurred on purpose:

| | Read | Wrong | Compressed size |
|---|---|---|---|
| `src/packReader.js` | 209 | 0 | 16.3 KB |

A photo is one try. The camera gives several pictures a second, so a person who moves the phone a little gets many tries. Repeat it:

```sh
git clone --depth 1 https://github.com/zxing/zxing zxing
python tools/barcodePhotos.py zxing/core/src/test/resources/blackbox grey
node tools/barcodeRate.mjs grey
```

[zxing-wasm](https://github.com/Sec-ant/zxing-wasm) 3.1.9 read 251 of the same photos. It was not taken: its file has 959 KB before compression, and the Content-Security-Policy of the site would have to allow WebAssembly.

## Limits

- The tests draw a package and show it to Chromium and to the WebKit of Playwright. **Nobody has tried it on a real iPhone yet.** Focus, light and speed there are not known.
- The code of a carton needs a sharper picture than the code of a single package.
- The six digits of small American packages (UPC-E) are not read, neither here nor with the detector of Android.
- Where the camera does not work, the digits under the code can be typed.

## Where the food values come from

Names and values come from [Open Food Facts](https://world.openfoodfacts.org) under the [Open Database License](https://opendatacommons.org/licenses/odbl/1.0/). Its photos are not used. A product that is not there is written down once from the package and is found by its code from then on, in the diary of that person only.
