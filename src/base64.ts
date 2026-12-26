const ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Base64 of the UTF-8 bytes of a string (React Native has no built-in Buffer). */
export const toBase64 = (text: string): string => {
  const bytes = encodeURIComponent(text)
    .replace(/%([0-9A-F]{2})/g, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    )
    .split('')
    .map((c) => c.charCodeAt(0));

  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] as number;
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    out += ALPHABET.charAt(Math.floor(a / 4));
    out += ALPHABET.charAt((a % 4) * 16 + Math.floor((b ?? 0) / 16));
    out +=
      b === undefined
        ? '='
        : ALPHABET.charAt((b % 16) * 4 + Math.floor((c ?? 0) / 64));
    out += c === undefined ? '=' : ALPHABET.charAt(c % 64);
  }
  return out;
};
