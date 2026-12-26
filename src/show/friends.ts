import { Paint } from './paint';

type Pose = {
  turn?:number; lean?:number; bend?:number; stride?:number; gaze?:number;
  look?:number; blink?:boolean; mood?:'surprise'|'laugh'|'worry'|'sleep';
  left?:number; right?:number; ears?:number;
};

// Feet are the origin. The hands follow their own arcs so the winding arm
// can lead the eyes and the head can lag behind the weight of the hat.
export function friend(p:Paint, who:'dot'|'zig', x:number, y:number, size:number, pose:Pose={}) {
  const dot=who==='dot', edge=dot?'#c85859':'#178276', dark=dot?'#542844':'#153f45';
  const fur=dot?'#ff947f':'#53d7ac', cream=dot?'#fff0d9':'#d9ffde';
  const light=dot?'#ffb298':'#97f4c3';
  const {turn=0,lean=0,bend=0,stride=0,gaze=0,look=0,mood,ears=0}=pose;
  const sleepy=mood==='sleep', worried=mood==='worry';
  p.at(x,y,0,size);
  for(const s of [-1,1]){
    const foot=s*26+stride*s*18,up=-Math.max(stride*s,0)*22;
    const leg=`M${21*s} -47 Q${foot+s*7} -30 ${foot} ${up-13}`;
    p.line(leg,edge,24);p.line(leg,fur,17);
    p.oval(foot,up-10,21,12,edge);p.oval(foot,up-12,18,10,fur);
  }
  p.at(0,-13,lean,1+.19*bend,1-.2*bend);
  p.oval(0,-53,dot?61:46,57,edge);
  p.oval(0,-55,dot?58:43,54,p.grad(-100,0,light,fur));
  p.oval(5*turn,-44,dot?33:26,28,cream);
  if(dot)for(const s of [-1,1])p.oval(46*s,-47,6,6,cream);
  for(const s of [-1,1]){
    const rise=(s<0?pose.left:pose.right)??0;
    const handX=s*(72+30*Math.sin(Math.PI*rise)),handY=-14-128*rise;
    const path=`M${s*40} -64 Q${s*(70+35*rise)} ${-54+30*rise-83*rise*rise} ${handX} ${handY}`;
    p.line(path,edge,23);p.line(path,fur,16);
    p.oval(handX,handY,15,15,edge);p.oval(handX,handY-1,12,12,fur);
    p.oval(handX+4,handY-6,4,3,light);
  }
  p.at(3*turn,-133,turn*.075+ears*.08);
  if(dot){
    for(const s of [-1,1]){
      p.at(s*49,-48,-s*(.46+ears));
      p.oval(0,0,19,31,edge);p.oval(0,0,16,28,fur);p.oval(0,-1,9,17,cream);p.end();
    }
    p.oval(0,0,69,59,edge);p.oval(0,0,66,56,p.grad(-58,55,light,fur,'#ff7c71'));
    for(const s of [-1,0,1])p.oval(s*21,-43+6*Math.abs(s),s?5:7,s?5:7,cream);
  }else{
    p.at(0,-49,ears);
    p.line('M0 0 L-10 -18 L7 -30 L-4 -46',edge,9);
    p.oval(-4,-46,12,12,'#dc863a');p.oval(-4,-48,11,11,'#ffcf41');p.star(-6,-50,6,'#fff2a5');p.end();
    p.path('M-55 0 Q-58 -56 -42 -40 L-30 -67 L-16 -39 L-1 -70 L16 -41 L32 -64 L44 -39 Q57 -53 54 0 Q56 60 0 60 Q-56 60 -55 0',p.grad(-58,60,light,fur,'#2ec2a0'),edge,4);
  }
  p.at(8*turn,0);
  p.oval(0,27,dot?43:37,25,cream);
  for(const s of [-1,1]){
    const ex=s*20;
    if(sleepy || pose.blink || mood==='laugh') {
      p.line(`M${ex-11} -3 q11 ${sleepy?12:-14} 22 0`,dark,5);
    }else{
      p.oval(ex,-5,16,18,'#fff');
      p.oval(ex+gaze*5,-3+look*5,10.6,12,dark);
      p.oval(ex-3+gaze*5,-8+look*5,4,4,'#fff');
      p.line(`M${ex-9} ${-29+(worried?-s*5:0)} q9 -6 18 ${worried?s*10:0}`,dark,3.8);
    }
    p.oval(s*39,19,9,7,'#ff826b99');
  }
  if(mood==='surprise')p.oval(0,29,8,10,dark);
  else if(mood==='laugh'){
    p.path('M-18 21 Q0 26 18 21 Q16 41 0 41 Q-15 41 -18 21',dark);
    p.oval(0,36,9,4,'#ff7988');
  }else p.line(worried?'M-11 34 Q0 24 11 34':'M-15 24 Q0 41 15 24',dark,5);
  p.end();p.end();p.end();p.end();
}
