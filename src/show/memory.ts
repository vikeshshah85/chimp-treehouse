// One completed show. The only timing retained is a small number of
// coarse beats. No input coordinates, identity, dates or audio.
export type Shadow = {
  v:1; end:'shadow'; first:'fish'|'crab'; light:number; flip:number;
  lead:0|1; jump:0|1; answer:number; gather:number;
};
export type Pocket = {v:1; end:'pocket'; leftDot:boolean; first:number; last:number; wait:number; pause:number};
export type Keepsake=Shadow|Pocket;

export function readShow(value:unknown):Keepsake|undefined {
  if (!value || typeof value!=='object')return;
  const data=value as Record<string,unknown>;
  if(data.v!==1 || Object.keys(data).length>9)return;
  const beat=(n:unknown,min=0,max=5):n is number=>typeof n==='number' && Number.isInteger(n) && n>=min && n<=max;
  const {end,first,light,flip,lead,jump,answer,gather,leftDot,last,wait,pause}=data;
  if(end==='shadow' && (first==='crab'||first==='fish') && beat(light,-3,3) && beat(flip,-1,1)
    && (lead===0||lead===1) && (jump===0||jump===1) && beat(answer) && beat(gather))
    return {v:1,end,first,light,flip,lead,jump,answer,gather};
  if(end==='pocket' && typeof leftDot==='boolean' && beat(first,-1,1) && first!==0
    && beat(last,-1,1) && last!==0 && beat(wait) && beat(pause))
    return {v:1,end,leftDot,first,last,wait,pause};
}
