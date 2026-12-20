import { manifestResponse, optionsResponse } from "@/lib/addon/http";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ config: string }> }) {
  const { config } = await ctx.params;
  return manifestResponse(config);
}

export function OPTIONS() {
  return optionsResponse();
}
