import test from 'node:test';
import assert from 'node:assert/strict';
import { ROUTE } from '../src/campaign/route.js';
import { inRound } from '../src/campaign/rounds.js';
import { forecast } from '../src/world/fronts.js';
import { pennant } from '../src/world/pennant.js';
import { COURT } from '../src/world/court.js';

test('Wechselndes Wetter im Freien, kein Doppelniederschlag oder Schneesturm im Saal',()=>{
  for(const {location,final} of ROUTE){
    for(const l of [location,inRound(location,2)]) {
      for(const w of ['klar','regen','schnee','sturm','nebel']){
        const front=forecast(l,w);
        if(l.indoor||final){assert.equal(front,null);continue}
        assert.ok(front.length>=2);
        for(const phase of front){
          assert.ok(phase.last>0);
          assert.ok(!phase.snow||!phase.rain);
          if(w==='schnee') assert.ok(phase.snow && !phase.rain);
          if(w==='regen') assert.ok(phase.rain && !phase.snow);
        }
      }
    }
  }
});
test('Windband bleibt fest am Pfosten und bewegt sich bei 30 und 60 Bildern gleich',()=>{
  const simulate=rate=>{
    const strip=pennant({gust:.9},1.2,'#ee4422');
    for(let i=0;i<rate*4;i++)strip.update(1/rate);
    assert.equal(strip.mesh.position.x,COURT.postX);
    const pos=strip.mesh.geometry.attributes.position;
    assert.equal(pos.getX(0),0);
    assert.equal(pos.getZ(0),0);
    assert.ok(pos.getX(10)>.1 && pos.getZ(10)>.1);
    assert.ok(pos.array.every(Number.isFinite));
    return pos.array;
  };
  assert.deepEqual(simulate(30),simulate(60));
});
