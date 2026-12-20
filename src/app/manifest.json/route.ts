import { manifestResponse, optionsResponse } from "@/lib/addon/http";

export const dynamic = "force-dynamic";

export function GET() {
  return manifestResponse();
}

export function OPTIONS() {
  return optionsResponse();
}
