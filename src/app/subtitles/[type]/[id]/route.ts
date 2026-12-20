import { optionsResponse, subtitlesResponse } from "@/lib/addon/http";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(req: Request, ctx: { params: Promise<{ type: string; id: string }> }) {
  const { type, id } = await ctx.params;
  return subtitlesResponse(req, type, [id]);
}

export function OPTIONS() {
  return optionsResponse();
}
