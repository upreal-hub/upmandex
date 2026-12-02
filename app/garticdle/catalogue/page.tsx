import Community from "../Community";
export default async function Page({searchParams}:{searchParams:Promise<{id?:string|string[]}>}) {
  const {id}=await searchParams;
  return <Community view="catalogue" id={typeof id==="string"?id:undefined}/>;
}
