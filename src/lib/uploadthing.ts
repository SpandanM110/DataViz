/**
 * UploadThing v7: useUploadThing is obtained via generateReactHelpers with our file router.
 * @see https://docs.uploadthing.com/api-reference/react
 */

import { generateReactHelpers } from "@uploadthing/react";
import type { OurFileRouter } from "@/app/api/uploadthing/core";

export const { useUploadThing, uploadFiles } =
  generateReactHelpers<OurFileRouter>();
