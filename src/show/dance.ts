import { arc, bell, mix, smooth, wave } from './toy';
import type { Paint } from './paint';

type Side = 0 | 1;
type Beat = 'enter' | 'copy' | 'skip' | 'ready' | 'leap' | 'bow' | 'done';
const ink = '#402940', light = '#ffe4a1';
const { sin, cos, PI } = Math;
const centre = 555, floor = 443;

// A child can keep playing a part while waiting. Only a touch on the
// opposite shadow can answer it. Close taps still get two full moves.
export class Dance {
  time = 0;
  age = 0;
  beat: Beat = 'enter';
  lead?: Side;
  copyLead:Side=0;
  answer=0;
  gather=0;
  tapped = [-10,-10];
  private move = [-10,-10];
  constructor(private sound: (name: 'pop'|'boing'|'knock'|'moonhop'|'plop'|'sparkle'|'place')=>void) {}
  get zoom() { return smooth((this.time-.18)/1.12); }
  get waiting() { return this.beat==='copy' || this.beat==='ready'; }
  get prompt() {
    if (!this.waiting) return '';
    if (this.lead!==undefined) return this.lead===0?'ls.zigTurn':'ls.dotTurn';
    return this.beat==='copy'?'ls.shadows':'ls.encore';
  }
  private change(beat:Beat) {
    this.beat=beat;
    this.age=0;
    if (this.waiting) this.lead=undefined;
  }
  tap(i:Side) {
    const since=this.time-this.tapped[i];
    this.tapped[i]=this.time;
    if (since>.12) this.sound(i?'knock':'pop');
    if (!this.waiting) return;
    if (this.lead===undefined) this.lead=i;
    if (this.time-this.move[i]>.68) this.move[i]=this.time;
    if (this.lead!==i) {
      const delay=Math.min(5,Math.round((this.time-this.move[this.lead])*4));
      if(this.beat==='copy'){this.copyLead=this.lead;this.answer=delay;}
      else this.gather=delay;
      this.change(this.beat==='copy'?'skip':'leap');
    }
  }
  step(dt:number) {
    this.time+=dt;
    this.age+=dt;
    const crossed=(at:number)=>this.age>=at && this.age-dt<at;
    switch(this.beat) {
      case 'enter':
        if(crossed(.72)) this.sound('boing');
        if(this.age>=1.36) this.change('copy');
        break;
      case 'skip':
        if(crossed(.92)||crossed(1.35)) this.sound('boing');
        if(this.age>=1.92) this.change('ready');
        break;
      case 'leap':
        if(crossed(.38)) this.sound('moonhop');
        if(crossed(.83)) this.sound('sparkle');
        if(crossed(1.33)) this.sound('plop');
        if(crossed(1.55)) this.sound('pop');
        if(this.age>=1.85) this.change('bow');
        break;
      case 'bow':
        if(crossed(.59)) this.sound('place');
        if(this.age>=2.25) this.change('done');
    }
  }

  draw(p:Paint) {
    const t=this.time, z=this.zoom;
    const skip=this.beat==='skip'?this.age:-1;
    const leap=this.beat==='leap'?this.age:-1;
    const bow=this.beat==='bow'?this.age:-1;
    const rise=arc((leap-.38)/.95);
    const reach=smooth((leap-.32)/.49)-smooth((leap-1.01)/.39);
    const pair=smooth((skip-.73)/.54)-smooth((skip-1.39)/.52);
    const hold=smooth((bow-.05)/.38);
    const together=this.beat==='done'?1:hold;
    const dip=smooth((bow-.36)/.56)-smooth((bow-1.31)/.58);
    const land=wave(leap-1.33,18);
    const inwards=62*pair+67*reach+56*together;
    const sway=pair*29*sin((skip-.9)*7);
    const link=pair+reach+together;
    const grip=smooth((link-.57)/.43);
    const contactX=centre+sway;
    const contactY=floor-83-129*rise-49*pair+19*dip;
    p.at(0,0);
    p.c.globalAlpha=z;
    p.halo(centre,313,406,'#fff7bfdb',236);
    p.end();
    for(const i of [0,1] as const) {
      const d=i?-1:1; // towards the partner
      const gesture=t-this.move[i], tap=t-this.tapped[i];
      const echo=this.beat==='copy'||this.beat==='skip';
      const step=echo?bell(gesture/.82):0;
      const spin=echo && this.lead===0? smooth((gesture-.09)/.59)*2*PI : 0;
      const kick=this.lead===1?step:0;
      const ready=this.beat==='ready' && this.lead===i ? smooth(gesture/.16) : 0;
      const gather=ready*.56+(this.beat==='leap'?(.56+.55*bell(leap/.38))*(1-smooth((leap-.27)/.16)):0);
      const bend=gather+.54*land+.62*dip+.28*wave(gesture-.73);
      const bounce=arc((skip-.92)/.38)+arc((skip-1.35)/.38);
      const enter=i?arc((t-.69)/.62):arc((t-.24)/.88);
      const x=mix(i?908:800,centre-d*171,i?smooth((t-.65)/.64):smooth((t-.24)/.88))
        + d*(inwards+step*22)+sway;
      const lift=rise*82+step*34+bounce*32+enter*39;
      const y=mix(456,floor,z)-lift;
      const scale=i?smooth((t-.58)/.47):mix(.79,1,z);
      const watch=this.beat==='copy' && this.lead!==undefined && this.lead!==i
        ? bell((t-this.move[this.lead]-.08)/.74) : 0;
      const lean=-.055*d+.042*sin(4*t+i)+d*(.2*kick+.09*rise+.14*dip+.14*watch)+.18*wave(tap);
      const joy=step>.26 || rise>.2 || dip>.32 || bounce>.25;
      if(!scale) continue;
      p.at(x,y+lift,0,scale);
      p.oval(0,0,63-lift*.32,7,'#853e5245');
      if(this.waiting && this.lead!==i) {
        p.halo(0,-102,165,'#fffef0',166);
        p.oval(0,0,78+9*sin(t*5),6,'#fffcea');
      }
      if(tap<.48) {
        for(let k=0;k<9;k++) {
          const a=k*2*PI/9;
          p.star((85+106*tap)*cos(a),-111+(103+88*tap)*sin(a),10*(1-tap/.48),'#fff',a+tap);
        }
      }
      p.end();
      p.at(x,y,0,scale);
      // Two separate feet. Plant the supporting foot and flick the other
      // outwards, then tuck both knees under the jump.
      const turn=cos(spin);
      for(const s of [-1,1]){
        const flick=s===-d?kick:0;
        const foot=s*(24*turn+flick*54+14*rise+6*bend);
        const toe=-11-48*flick-18*rise-14*bounce*(s===d?1:0);
        p.line(`M${18*s} ${-44+21*bend} Q${34*s} -32 ${foot} ${toe}`,ink,18);
        p.oval(foot,toe,19,11,ink,s*(.53*flick+.43*rise));
      }
      const breathe=3*sin(t*4.3)+7*wave(tap);
      const width=(1+.12*bend)*(.67+.33*Math.abs(turn));
      const height=1-.21*bend+breathe/220;
      p.at(0,0,lean,width,height);
      p.oval(0,-66,i?41:58,56,ink);
      if(turn>0)p.oval(17*sin(spin),-62,26*turn,29,'#633952');
      for(const s of [-1,1]) {
        const inner=s===d;
        const join=inner?pair+together:0;
        const up=inner?reach:rise*.68;
        const arm=sin(t*4+s)*.08 + step*(.72+s*d*.49) + .22*wave(tap);
        let wrist=s*(71+24*arm+join*38+31*up);
        let h=-34-77*arm-48*join-96*up+18*gather;
        if(inner && grip>0) {
          // Undo this dancer's lean and squash to plant both palms on
          // the same moving point, even during a tap or landing.
          const dx=contactX-x-d*6, dy=contactY-y;
          wrist=mix(wrist,(cos(lean)*dx+sin(lean)*dy)/width,grip);
          h=mix(h,(cos(lean)*dy-sin(lean)*dx)/height,grip);
        }
        p.line(`M${s*36} -77 Q${s*(62+18*arm)} ${-49-48*arm-45*up} ${wrist} ${h}`,ink,19);
        p.oval(wrist,h,14,14,ink);
      }
      p.at(0,-139+16*dip,lean*.32+d*.15*wave(tap-.07),1,1-.12*dip);
      if(i) {
        p.at(0,-55,.18*sin(5*t)+.54*wave(gesture-.08)+.58*land+.47*dip);
        p.line('M0 0 L-10 -12 L9 -22 L-2 -36',ink,6);
        p.oval(-2,-36,9,9,ink);p.oval(-2,-36,5,5,light);
        p.end();
        p.path('M-53 0 Q-56 -55 -45 -37 L-29 -65 L-14 -40 L0 -66 L16 -40 L31 -63 L44 -37 Q57 -54 53 3 Q56 57 0 57 Q-55 57 -53 0',ink);
      } else {
        for(const s of [-1,1]){
          const flap=s*.43+.48*wave(gesture-.12)+.57*land+.24*sin(spin);
          p.oval(s*47,-50,17,30,ink,flap);
          p.oval(s*47,-50,8,18,'#824856',flap);
        }
        p.oval(0,0,63,55,ink);
        if(turn>0)for(const s of [-1,0,1])p.oval(s*19*turn+20*sin(spin),-39+5*Math.abs(s),s?4:6,s?4:6,light);
      }
      if(turn>0) {
        p.at(24*sin(spin),4+8*dip,0,turn,1);
        for(const s of [-1,1]) {
          const ex=s*20;
          if(joy || (t+i*.6)%3.7<.13) p.line(`M${ex-9} 2 q9 -13 18 0`,light,5);
          else {
            p.oval(ex,0,14,16,light);
            p.oval(ex+5*d,-1,8,10,ink);
            p.oval(ex+5*d-3,-5,2.6,2.6,'#fff');
          }
        }
        if(joy) p.path('M-15 21 Q0 25 15 21 Q11 39 0 38 Q-11 38 -15 21',light);
        else p.line('M-12 22 Q0 33 12 22',light,4);
        p.end();
      }
      p.end();p.end();p.end();
    }
    if(leap>.82 && leap<1.55){
      const u=(leap-.82)/.73;
      p.star(centre,231,23*bell(u*2.7),'#fffaf1',u);
      for(let k=0;k<11;k++){
        const a=2*PI*k/11;
        p.star(centre+(18+124*u)*cos(a),231+(18+93*u)*sin(a)+48*u*u,11*bell(u),'#fff',u*3);
      }
    }
  }
}
