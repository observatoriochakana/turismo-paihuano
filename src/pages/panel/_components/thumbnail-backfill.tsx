import { useEffect, useRef } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import type { Doc, Id } from "@/convex/_generated/dataModel.d.ts";
import { useRequiredAdminPassword } from "@/lib/admin-session.ts";
import { thumbnailFromUrl, uploadBlob } from "../_lib/thumbnail.ts";

type Item = Pick<Doc<"businesses">, "_id" | "thumbId"> & { photoUrls: string[] };

// Creates missing thumbnails for businesses saved before thumbnails existed.
// Runs quietly in the background while the admin has the panel open.
export default function ThumbnailBackfill({ businesses }: { businesses: Item[] }) {
  const adminPassword = useRequiredAdminPassword();
  const generateUploadUrl = useMutation(api.businesses.generateUploadUrl);
  const setThumbnail = useMutation(api.businesses.setThumbnail);
  const attempted = useRef(new Set<Id<"businesses">>());

  useEffect(() => {
    const pending = businesses.filter((b) => !b.thumbId && b.photoUrls[0] && !attempted.current.has(b._id));
    if (pending.length === 0) return;
    const run = async () => {
      for (const b of pending) {
        attempted.current.add(b._id);
        try {
          const blob = await thumbnailFromUrl(b.photoUrls[0]);
          const storageId = (await uploadBlob(await generateUploadUrl({ adminPassword }), blob)) as Id<"_storage">;
          await setThumbnail({ id: b._id, thumbId: storageId, adminPassword });
        } catch {
          // Cards fall back to the full photo; retried next time the panel opens.
        }
      }
    };
    void run();
  }, [businesses, adminPassword, generateUploadUrl, setThumbnail]);

  return null;
}
