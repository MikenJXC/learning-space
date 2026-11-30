import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { slideImages } from "@/db/schema";
import { json, requireApiUser } from "@/lib/auth";
import { ownedPptx, slideImageView } from "@/lib/slide-image-storage";

export async function GET(_request: Request, { params }: { params: Promise<{ assetId: string }> }) {
  const auth = await requireApiUser();
  if (auth.response) return auth.response;
  const { assetId } = await params;
  if (!await ownedPptx(assetId, auth.user.userId)) return json({ error: "文件不存在或无权访问" }, 404);
  const rows = await getDb().select().from(slideImages).where(eq(slideImages.assetId, assetId));
  return json({ images: rows.map(slideImageView) });
}
