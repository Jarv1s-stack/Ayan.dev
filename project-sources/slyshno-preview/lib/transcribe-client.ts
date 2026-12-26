export const isWhisperPrepared = () => false;
export async function prepareLocalWhisper(_progress: (message: string) => void): Promise<void> {
  throw new Error('Распознавание недоступно в статическом демо.');
}
export async function transcribeLocally(_file: File, _progress: (message: string) => void): Promise<string> {
  throw new Error('Распознавание недоступно в статическом демо.');
}
