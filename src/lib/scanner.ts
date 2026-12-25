import { BarcodeDetector, prepareZXingModule } from 'barcode-detector/ponyfill';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';
import { BARCODE_FORMATS, normalizeBarcode } from './barcode';

let detector: BarcodeDetector | undefined;

/** Prépare le lecteur avec le .wasm hébergé par l'app (par défaut il vient d'un CDN). */
export function prepareScanner(): BarcodeDetector {
  if (!detector) {
    prepareZXingModule({
      overrides: {
        locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path),
      },
      fireImmediately: true,
    });
    detector = new BarcodeDetector({ formats: [...BARCODE_FORMATS] });
  }
  return detector;
}

export async function readBarcode(source: ImageBitmapSource): Promise<string | null> {
  for (const result of await prepareScanner().detect(source)) {
    const code = normalizeBarcode(result.rawValue, result.format);
    if (code) return code;
  }
  return null;
}
