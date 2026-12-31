import sharp from 'sharp';
import {readdir} from 'node:fs/promises';
const stage=process.argv[2],folder='../docs/interface/'+stage;
const files=await readdir(folder);
for(const size of [1440,834,390]){
  const cols=size===390?6:4;
  const w=size===390?176:size===834?266:345;
  const h=Math.round(w*(size===390?844:960)/size);
  const screens=files.filter(f=>f.endsWith('-'+size+'.webp'));
  if(!screens.length)continue;
  const cells=await Promise.all(screens.map(async(name,i)=>({
    input:await sharp(folder+'/'+name).resize(w,h).png().toBuffer(),
    left:i%cols*(w+4),top:Math.floor(i/cols)*(h+4)
  })));
  await sharp({create:{width:(w+4)*cols,height:Math.ceil(cells.length/cols)*(h+4),channels:3,background:'#999'}}).composite(cells).png().toFile(folder+'/grid-'+size+'.png');
}
