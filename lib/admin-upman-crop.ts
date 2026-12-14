import sharp from "sharp";

export async function cropUpmanArtwork(original:Buffer, x:number, y:number, zoom:number, trim:boolean) {
  const input=sharp(original,{limitInputPixels:16_000_000});
  const {format,width,height,pages}=await input.metadata();
  if(!width||!height||!["png","jpeg","webp"].includes(format??"")||(pages??1)>1)throw new Error("Unsupported image");
  const {data,info}=await input.rotate().toColourspace("srgb").ensureAlpha().raw().toBuffer({resolveWithObject:true});
  let left=0,top=0,right=info.width-1,bottom=info.height-1;
  if(trim){
    left=info.width;top=info.height;right=-1;bottom=-1;
    for(let py=0;py<info.height;py++)for(let px=0;px<info.width;px++){
      if(data[(py*info.width+px)*4+3]!==0){
        left=Math.min(left,px);right=Math.max(right,px);top=Math.min(top,py);bottom=Math.max(bottom,py);
      }
    }
    if(right<left||bottom<top)throw new Error("Empty illustration");
  }
  const dimension=Math.round(512*zoom/100);
  const scaled=await sharp(data,{raw:{width:info.width,height:info.height,channels:4}})
    .extract({left,top,width:right-left+1,height:bottom-top+1})
    .resize(dimension,dimension,{fit:"inside"}).png().toBuffer({resolveWithObject:true});
  const offsetX=Math.round(512*x/100-scaled.info.width/2),offsetY=Math.round(512*y/100-scaled.info.height/2);
  const cropX=Math.max(0,-offsetX),cropY=Math.max(0,-offsetY);
  const cropWidth=Math.min(scaled.info.width-cropX,512-Math.max(0,offsetX));
  const cropHeight=Math.min(scaled.info.height-cropY,512-Math.max(0,offsetY));
  if(cropWidth<=0||cropHeight<=0)throw new Error("Illustration outside frame");
  const visible=await sharp(scaled.data).extract({left:cropX,top:cropY,width:cropWidth,height:cropHeight}).png().toBuffer();
  return sharp({create:{width:512,height:512,channels:4,background:{r:0,g:0,b:0,alpha:0}}})
    .composite([{input:visible,left:Math.max(0,offsetX),top:Math.max(0,offsetY)}]).png().toBuffer();
}
