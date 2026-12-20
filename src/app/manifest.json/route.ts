import { manifest, preflight } from '@/app/addon';

export const OPTIONS = preflight;
export function GET() {
  return manifest(false);
}
