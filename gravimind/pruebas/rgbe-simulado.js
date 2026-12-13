// RGBELoader SIMULADO, solo para pruebas. Ignora el archivo y devuelve un entorno
// sintético de 128 × 64 con una zona muy brillante hacia +X y un piso oscuro.
import { DataUtils, HalfFloatType } from 'three';

export class RGBELoader {
  parse(buffer) {
    if (!(buffer instanceof ArrayBuffer)) throw new Error('RGBELoader simulado: no es un ArrayBuffer');
    if (new TextDecoder().decode(buffer.slice(0, 5)) === 'ROTO!') throw new Error('THREE.RGBELoader: Bad File Format: bad initial token');
    const grande = new TextDecoder().decode(buffer.slice(0, 64)).includes('ANCHO=1024');   // para probar con la resolucion de un .hdr de 1k
    const width = grande ? 1024 : 128, height = width / 2, data = new Uint16Array(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const el = (0.5 - (y + 0.5) / height) * Math.PI, az = ((x + 0.5) / width - 0.5) * 2 * Math.PI;
      const haciaX = Math.cos(el) * Math.cos(az);                        // +X es el centro de la imagen
      const v = el < 0 ? 0.05 : 0.4 + 30 * Math.pow(Math.max(0, haciaX), 8);
      const i = (y * width + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = DataUtils.toHalfFloat(v);
      data[i + 3] = DataUtils.toHalfFloat(1);
    }
    return { width, height, data, header: '', gamma: 1, exposure: 1, type: HalfFloatType };
  }
}
