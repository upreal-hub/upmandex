import Workspace from "../workspace/Workspace";
import ProfileCosmeticsManager from "./ProfileCosmeticsManager";
import { listProfileCosmetics } from "@/lib/profile-cosmetics";

export default async function ProfileCosmeticsPage() {
  const assets = await listProfileCosmetics();
  return <><header className="admin-heading"><h1>Cosmetics</h1></header><ProfileCosmeticsManager initialAssets={assets.map((asset) => ({ ...asset, createdAt: asset.createdAt.toISOString(), updatedAt: asset.updatedAt.toISOString() }))}/><Workspace section="cosmetics"/></>;
}

