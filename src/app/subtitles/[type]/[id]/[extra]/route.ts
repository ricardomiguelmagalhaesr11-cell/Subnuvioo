import { optionsResponse, subtitlesResponse } from "@/lib/addon/http";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(
  req: Request,
  ctx: { params: Promise<{ type: string; id: string; extra: string }> },
) {
  const { type, id, extra } = await ctx.params;
  return subtitlesResponse(req, type, [id, extra]);
}

export function OPTIONS() {
  return optionsResponse();
}
