export type InputMode = 'text' | 'file';

declare global {
  interface Window {
    saveAs: (blob: Blob, filename: string) => void;
    // Fix: Add PizZip to the Window interface to resolve type errors in fileService.ts.
    PizZip: any;
  }
}