import { decodeInput, GedcomError, maxGedcomBytes } from './codec.ts'

export async function readInput(file: File) {
  if (file.size > maxGedcomBytes) throw new GedcomError('file-too-large')
  return decodeInput(new Uint8Array(await file.arrayBuffer()))
}

export async function readFile(file: File) {
  return (await readInput(file)).text
}
