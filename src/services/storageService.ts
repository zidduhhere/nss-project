import { useEffect, useState } from "react";
import supabase from "@/services/supabase";

/**
 * Buckets that hold private/PII content and must be resolved via signed URLs.
 * Anything not listed here (e.g. website-images) is served from a public bucket.
 */
const PRIVATE_BUCKETS = [
  "volunteer-photos",
  "volunteer-signatures",
  "blood-donations",
  "tree-tagging",
] as const;

export type PrivateBucket = (typeof PRIVATE_BUCKETS)[number];

/**
 * Extracts the object path from a Supabase "public URL" string that was
 * generated before the bucket was made private. Works for both
 * `/object/public/<bucket>/<path>` and a bare path already being passed in.
 */
export function extractStoragePath(bucket: string, urlOrPath: string): string {
  const marker = `/object/public/${bucket}/`;
  const idx = urlOrPath.indexOf(marker);
  if (idx !== -1) {
    return decodeURIComponent(urlOrPath.slice(idx + marker.length));
  }
  return urlOrPath;
}

/**
 * Resolves a stored certificate/photo URL into a short-lived signed URL.
 * RLS on storage.objects decides whether the caller is actually allowed to
 * read the object; this call fails (returns null) if they are not.
 */
export const storageService = {
  getSignedUrl: async (
    bucket: PrivateBucket,
    urlOrPath: string | null | undefined,
    expiresInSeconds = 300
  ): Promise<string | null> => {
    if (!urlOrPath) return null;
    const path = extractStoragePath(bucket, urlOrPath);
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(path, expiresInSeconds);

    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  },

  /** Opens a submission's certificate/screenshot in a new tab via a signed URL. */
  openCertificate: async (
    submissionType: "Blood Donation" | "Tree Tagging",
    urlOrPath: string | null | undefined
  ): Promise<void> => {
    const bucket: PrivateBucket =
      submissionType === "Blood Donation" ? "blood-donations" : "tree-tagging";
    const signedUrl = await storageService.getSignedUrl(bucket, urlOrPath);
    if (signedUrl) window.open(signedUrl, "_blank");
  },
};

/**
 * React hook that resolves a stored private-bucket URL into a signed URL
 * for direct use in an `<img src>` or similar.
 */
export function useSignedUrl(
  bucket: PrivateBucket,
  urlOrPath: string | null | undefined
) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!urlOrPath) {
      setSignedUrl(null);
      return;
    }
    setLoading(true);
    storageService.getSignedUrl(bucket, urlOrPath).then((resolved) => {
      if (!cancelled) {
        setSignedUrl(resolved);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [bucket, urlOrPath]);

  return { signedUrl, loading };
}
