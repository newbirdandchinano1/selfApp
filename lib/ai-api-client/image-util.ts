/**
 * AI 图片入参工具（data URI / 纯 Base64）。
 */
export function splitImageBase64AndMime(
  input: string,
  defaultMime = 'image/jpeg',
): { image_base64: string; image_mime_type: string } {
  const s = input.trim();
  const m = s.match(/^data:([^;]+);base64,(.+)$/is);
  if (m) {
    const image_mime_type = (m[1] || defaultMime).trim() || defaultMime;
    return { image_mime_type, image_base64: m[2].replace(/\s/g, '') };
  }
  return { image_mime_type: defaultMime, image_base64: s.replace(/\s/g, '') };
}
