/**
 * Nén ảnh hoàn toàn cục bộ trên thiết bị bằng Canvas trước khi lưu vào IndexedDB / localStorage.
 * Không gửi bất kỳ dữ liệu nào ra ngoài.
 */
export async function compressLocalImageFile(
  file: File,
  options: { maxDimension?: number; quality?: number } = {}
): Promise<{ dataUrl: string; approxKb: number }> {
  const maxDimension = options.maxDimension ?? 640;
  const quality = options.quality ?? 0.72;

  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP...).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không thể đọc hình ảnh này.'));
      el.src = objectUrl;
    });

    const ratio = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * ratio));
    const height = Math.max(1, Math.round(img.height * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Trình duyệt không hỗ trợ xử lý hình ảnh cục bộ.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (dataUrl.length > 260_000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.55);
    }

    const approxKb = Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024));
    return { dataUrl, approxKb };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
