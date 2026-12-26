import { Paint } from './paint';
import { crab,hat } from './puppets';
import { arc,bell,smooth,Toy,wave } from './toy';

export function toes(p:Paint,time:number,x:number,y:number,count:number,stride:number,squash:number) {
  for(let i=0;i<count;i++){
    const side=i<count/2?-1:1;
    const foot=x+(i-(count-1)/2)*stride+side*7;
    const step=Math.sin(15*time+i*Math.PI);
    const knee=foot+side*(7+squash*9);
    const line=`M${foot} ${y-57+squash*18} Q${knee} ${y-52} ${knee} ${y-28} L${foot+step*7} ${y-Math.max(step,0)*12}`;
    p.line(line,'#b82f4d',15);
    p.line(line,'#ff8659',8);
  }
}

// The first side holds its lift. The second releases the loaded brim.
// Little Crab pushes down into the hat, then flies clear of the turning rim.
export class Boat {
  private rock=0;
  private speed=0;
  private roll=0;
  private start=-20;
  private upside=false;
  private found?:number;
  tip(side:number){ this.rock=side; this.speed+=side*1.4; }
  toss(now:number,flip:boolean){ this.rock=0; this.start=now; this.upside=flip; }
  find(now:number){ this.found=now; }
  draw(p:Paint,toy:Toy,dt:number){
    const now=toy.time, age=now-this.start;
    const tuck=bell(age/.24), air=age-.19;
    const turn=this.upside?smooth(air/.87):0;
    const lift=this.found===undefined?0:smooth((now-this.found)/.72);
    this.speed+=(66*(this.rock*.29-this.roll)-10*this.speed)*dt;
    this.roll+=this.speed*dt;
    const bob=Math.sin(5*now);
    const tilt=this.roll+.045*bob+.28*Math.sin(12*air)*arc(air/1.14);
    const drop=wave(air-.87,21);
    p.oval(640,688,214,18,'#63367655');
    p.at(640,536+85*turn+26*tuck+13*drop,tilt);
    if(this.upside && air>.49 && !lift) toes(p,now,0,61,4,30,0);
    else {
      const c=toy.crab();
      const size=.72+.32*lift;
      p.at(this.roll*240,-15-(this.upside?242:144)*arc(air/.81)+76*turn-128*bell(lift),
        -tilt+.28*drop,size*(1+.14*tuck),size*(1-.18*tuck));
      p.c.translate(-c.x,-c.y);
      crab(p,toy);
      p.end();
    }
    hat(p,toy,false,{x:0,y:-95*arc(air/.87)-225*lift,size:2.02,angle:Math.PI*(1+turn),flex:.2*bob+bell(lift)+tuck+.7*drop});
    p.end();
  }
}
