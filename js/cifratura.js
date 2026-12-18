// Legge salvataggio.dat del gioco, criptato da godot/script/cifratura.gd (repository del gioco):
// "PCS1" (4 byte) + IV (16 byte) + AES-256-CBC con riempimento PKCS#7; chiave = SHA-256 di "Buon-Omba".
// WebCrypto c'è nei browser e in Node 20+ (per le prove).
const SEME = "Buon-Omba";
const MAGIA = [0x50, 0x43, 0x53, 0x31];     // "PCS1"

export function criptato(byte) {
  return byte.length >= 36 && MAGIA.every((x, i) => byte[i] === x);
}

// il testo del file, o null se non è un file criptato del gioco
export async function decifra(byte) {
  if (!criptato(byte) || (byte.length - 20) % 16 !== 0) return null;
  const chiave = await crypto.subtle.importKey("raw",
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(SEME)), { name: "AES-CBC" }, false, ["decrypt"]);
  try {
    const chiaro = await crypto.subtle.decrypt({ name: "AES-CBC", iv: byte.slice(4, 20) }, chiave, byte.slice(20));
    return new TextDecoder("utf-8", { fatal: true }).decode(chiaro);
  } catch {
    return null;
  }
}
