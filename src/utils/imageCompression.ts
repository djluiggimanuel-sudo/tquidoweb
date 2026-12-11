/**
 * Comprime una imagen subida por el usuario a un máximo de 360x360 px
 * en formato JPEG liviano para cumplir con tamaño máximo y carga rápida (< 150 KB).
 */
export async function compressProfilePhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Por favor selecciona una imagen válida (JPG, PNG o WebP).');
  }

  const maxInputBytes = 8 * 1024 * 1024; // 8 MB límite de entrada
  if (file.size > maxInputBytes) {
    throw new Error('La imagen es muy pesada (máximo 8 MB).');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No pudimos leer la imagen seleccionada.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no soportado.'));
      img.onload = () => {
        const maxSide = 360;
        let width = img.width;
        let height = img.height;

        if (width > height && width > maxSide) {
          height = Math.round((height * maxSide) / width);
          width = maxSide;
        } else if (height >= width && height > maxSide) {
          width = Math.round((width * maxSide) / height);
          height = maxSide;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No fue posible procesar la imagen en este navegador.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.78);
        resolve(compressed);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
