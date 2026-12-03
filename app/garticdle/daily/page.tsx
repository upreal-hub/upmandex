import Practice from "../Game";
import Garticdle from "../v4/Game";

export default async function DailyPage({searchParams}:{searchParams:Promise<{practice?:string|string[]}>}) {
  const {practice}=await searchParams;
  return typeof practice==="string" ? <Practice/> : <Garticdle initialView="Play"/>;
}
