const assert = require('node:assert/strict');
global.window = global;
global.addEventListener = () => {};
for (const file of ['data','future_data','release_content','dungeon6_content','d4_extra_enemies','equipment_progression','game']) require('../js/' + file + '.js');
const D = ARSENE_DATA;
const game = Object.assign(Object.create(BattleGame.prototype), {
  saveProfile(){}, renderMenuSummary(){}, renderMenuPanel(){}, audio:{sfx(){}}
});
game.profile = game.freshProfile();
global.document={getElementById:()=>null,querySelector:()=>null};
Object.assign(game,{updateHUD(){},floating(){},setLog(){},battleSleep(){},turn:1,
  playerCombatStats:()=>({dex:100}),basicAttackSkill:()=>D.skills.attack,damageFor:()=>({value:100})});
async function check(job) {
  const h=game.profile=game.freshProfile();
  h.currentJob=job; h.jobs[job]={level:1,exp:0}; h.unlockedJobs.push(job);
  h.flags.rebirthUnlocked=true;
  h.inventory.rebirthArcana=1;
  for(let n=0;n<=1;n++){
    game.grantJobExp(1e8);
    game.profile=JSON.parse(JSON.stringify(game.profile));
    const enemy={hp:500,alive:true,name:'test',uid:'dummy'};
    game.enemies=[enemy];
    game.player={stats:{maxHp:1000},buffs:{},hp:200};
    if(job==='ronin'){
      const old=Math.random;
      try {
        Math.random=()=>.31;
        game.triggerEvade(enemy,'player',{});
        assert.equal(enemy.hp,500-n*100);
        Math.random=()=>.01;
        game.triggerEvade(enemy,'player',{});
        assert.equal(enemy.hp,400-n*100);
        assert.equal(game.player.hp,230+20*n);
        assert.equal(game.player.instantEdge,n?.17:.15);
        game.triggerEvade('player',enemy,{});
        assert.equal(enemy.hp,400-n*100);
      } finally {Math.random=old;}
    } else {
      for(const id of ['poisonArrow','poisonArrow','flameArrow']) game.applySkillDebuff(D.skills[id],enemy);
      assert.deepEqual(enemy.arrowDots.map(d=>d.turns),[4+n,4+n]);
      const dmg=enemy.arrowDots.reduce((v,d)=>v+d.damage,0);
      assert.ok(dmg>=47);
      game.applySkillDebuff(D.skills.arrowRain,enemy);
      assert.equal(enemy.hp,500-dmg);
      for(let j=0;j<4+n;j++) assert.equal(await game.finishArrowDots(),false);
      assert.equal(enemy.hp,500-dmg*(5+n));
      assert.equal(enemy.arrowDots.length,0);
      enemy.hp=1;
      game.applySkillDebuff(D.skills.poisonArrow,enemy);
      let count=0, rewards=0;
      game.rollDrops=()=>[['test',1]];
      game.grantEnemyReward=e=>{assert.deepEqual(e.rolledDrops,[['test',1]]);rewards++;};
      game.isPendingBossTransform=()=>!!n;
      game.transformPendingBoss=()=>{count+=2;};
      game.victory=()=>{count++;};
      assert.equal(await game.finishArrowDots(),true);
      assert.equal(await game.finishArrowDots(),false);
      assert.equal(count,1+n);
      assert.equal(rewards,n?0:1);
      const counterTarget={hp:1,alive:true};
      game.applyIndirectDamage(counterTarget,100);
      game.applyIndirectDamage(counterTarget,100);
      assert.equal(rewards,n?0:2);
    }
    if(!n)assert.ok(game.doRebirth(job).ok);
  }
}
check('ronin').then(()=>check('hunter')).then(()=>console.log('evade and DOT passed'));
