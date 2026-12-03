import Garticdle from "../v4/Game";
export default async function Page({searchParams}:{searchParams:Promise<{mode?:string|string[]}>}) {
  const {mode}=await searchParams;
  return <Garticdle initialView="Leaderboards" initialMode={mode==="pixel"?"Pixel":"Classic"}/>;
}
