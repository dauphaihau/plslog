export function isBase64(link: string | null | undefined | ArrayBuffer): boolean {
  if (!link || typeof link !== 'string') return false;
  return link.startsWith('data:image/') && link.includes(';base64');
}