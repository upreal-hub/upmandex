export const isStreamSpritePath = (path: string) => /^\/upmans\/[a-z0-9_-]+\.png$/i.test(path);
const isSubmissionPath = (path: string) => /^\/api\/submission-media\/[a-z0-9]+$/i.test(path);
export const isVersionedArtworkPath = (path: string) => /^\/api\/upman-art\/revision-[a-f0-9]{64}$/.test(path);

export function isStreamSubmissionRequest(path: string, search: string) {
  return (isSubmissionPath(path) || isVersionedArtworkPath(path)) && search === "?stream=1";
}

export function streamUpmanImage(image: string | null) {
  return image && (isSubmissionPath(image) || isVersionedArtworkPath(image)) ? image + "?stream=1" : image;
}
