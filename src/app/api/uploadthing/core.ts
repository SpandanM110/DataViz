/**
 * UploadThing file routes. Dataset uploader for CSV/JSON/TXT so the app stays light:
 * files live in UploadThing storage; chat message contains only the file URL.
 * @see https://docs.uploadthing.com/getting-started/appdir
 */

import { createUploadthing, type FileRouter } from "uploadthing/next";

const f = createUploadthing();

export const ourFileRouter = {
  datasetUploader: f({
    blob: { maxFileSize: "32MB", maxFileCount: 1 },
  })
    .middleware(async () => ({ uploadedAt: Date.now() }))
    .onUploadComplete(async ({ file }) => {
      return { url: file.ufsUrl ?? file.url, name: file.name };
    }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
