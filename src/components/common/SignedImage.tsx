import { PrivateBucket, useSignedUrl } from "@/services/storageService";

interface SignedImageProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> {
  bucket: PrivateBucket;
  path: string | null | undefined;
}

/** Renders an <img> for a file in a private storage bucket, resolving a signed URL first. */
export function SignedImage({ bucket, path, ...imgProps }: SignedImageProps) {
  const { signedUrl } = useSignedUrl(bucket, path);
  if (!signedUrl) return null;
  return <img src={signedUrl} {...imgProps} />;
}
