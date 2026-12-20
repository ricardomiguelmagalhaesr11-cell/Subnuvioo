import { subtitles, preflight } from '@/app/addon';

export const OPTIONS = preflight;
export const GET = subtitles(false);
