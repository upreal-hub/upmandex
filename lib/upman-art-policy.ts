export const managedArtFile = "garticupman.png";

export function spriteAccess(input: {
  privateSite: boolean; member: boolean; protectedArt: boolean; admin: boolean; owns: boolean;
}) {
  return (!input.privateSite || input.member) && (!input.protectedArt || input.admin || input.owns);
}
