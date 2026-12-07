export const PLANT_PHOTO_ONLY_MSG = "Please upload only a plant, leaf, or farm photo.";

/**
 * Lightweight client-side pre-check before submitting to OpenCV Vision AI:
 * rejects non-image files, UI screenshots, flat graphics, and clearly non-plant images.
 */
export async function validatePlantFarmImage(
  file: File,
  allowProduce = false
): Promise<string | null> {
  if (!file.type || !file.type.startsWith("image/")) {
    return PLANT_PHOTO_ONLY_MSG;
  }

  if (typeof document === "undefined") return null;

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Invalid image"));
      el.src = url;
    });

    const w = 96;
    const h = 96;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);

    let greenPx = 0;
    let warmCropPx = 0;
    let flatPx = 0;
    const total = w * h;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      if (g >= 28 && g > r * 1.03 && g > b * 1.05) {
        greenPx++;
      } else if (r >= 55 && r > b * 1.25 && g > b * 1.05) {
        warmCropPx++;
      }

      if (i >= 4) {
        const dr = Math.abs(r - data[i - 4]);
        const dg = Math.abs(g - data[i - 3]);
        const db = Math.abs(b - data[i - 2]);
        if (dr + dg + db <= 4) flatPx++;
      }
    }

    const greenRatio = greenPx / total;
    const warmRatio = warmCropPx / total;
    const flatRatio = flatPx / total;

    if (flatRatio >= 0.56) {
      return PLANT_PHOTO_ONLY_MSG;
    }

    if (allowProduce) {
      if (greenRatio < 0.035 && warmRatio < 0.16) {
        return PLANT_PHOTO_ONLY_MSG;
      }
    } else if (greenRatio < 0.09 && !(greenRatio >= 0.04 && warmRatio >= 0.24)) {
      return PLANT_PHOTO_ONLY_MSG;
    }

    return null;
  } catch {
    return PLANT_PHOTO_ONLY_MSG;
  } finally {
    URL.revokeObjectURL(url);
  }
}
