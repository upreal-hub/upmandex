import Community from "../Community";
export default async function Page({searchParams}:{searchParams:Promise<{mode?:string|string[]}>}) {
  const {mode}=await searchParams;
  return <Community view="board" initialMode={mode==="pixel"?"pixel":"classic"}/>;
}
