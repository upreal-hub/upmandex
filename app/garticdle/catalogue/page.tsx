import Garticdle from "../v4/Game";
export default async function Page({searchParams}:{searchParams:Promise<{id?:string|string[]}>}) {
  const {id}=await searchParams;
  return <Garticdle initialView="OC Catalogue" initialOC={typeof id==="string"?id:undefined}/>;
}
