/**
 * Read a text file, falling back to Windows-1252 when it isn't valid UTF-8.
 * Many Brazilian banks still export statements in that encoding, and reading
 * them as UTF-8 would turn "Descrição" into "Descri��o".
 */
export async function readTextFile(file: Blob): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}
