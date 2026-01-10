export function isBase64(link: string | null | undefined | ArrayBuffer): boolean {
  if (!link || typeof link !== 'string') return false;
  // Quick length check - 'data:image/;base64,' is minimum 18 chars
  if (link.length < 18) return false;
  return link.startsWith('data:image/') && link.includes(';base64');
}