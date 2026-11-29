const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const elements = new Set();
class Element {
  constructor() {
    this.listeners = {};
    this.classList = {add(){}, remove(){}};
    this.children = {};
  }
  addEventListener(type, fn) { this.listeners[type] = fn; }
  setAttribute() {}
  querySelector(key) { return this.children[key] ||= new Element(); }
  click() { this.listeners.click({stopPropagation(){}}); }
  showModal() { this.open = true; }
  close() { this.open = false; }
  remove() { elements.delete(this); }
}
const document = {
  createElement: () => new Element(), addEventListener(){},
  getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],
  body: {classList:{add(){},remove(){}}, appendChild(el){ elements.add(el); }}
};
const window = {BattleGame:class {}, addEventListener(){}};
const ctx = vm.createContext({window, document, console});
for (const file of ['js/otherworld.js','js/q_offer.js']) vm.runInContext(fs.readFileSync(file,'utf8'),ctx);
const game = window.arseneGame = new window.BattleGame();
game.profile = {};
game.renderMenuSummary = () => {};
const byId = id => [...elements].find(el => el.id === id);
let adResult = true;
window.arseneAdMob = {isNativeIOS:()=>true, showRewarded:async()=>adResult};
const flush = () => new Promise(resolve => setImmediate(resolve));

async function check() {
  const steps = [];
  const story = game.playNoiseSequence([{sys:'A'}, {sys:'B'}], {onClose:()=>steps.push('story')});
  const original = byId('ow-noise');
  original.click();
  let grants = 0;
  const watch = () => {
    assert(window.arseneQOffer.show('bossDrop',{onGrant:()=>{grants++; steps.push('reward');}}));
    const modal = [...elements].find(el => el.className === 'q-offer-modal');
    modal.listeners.click({target:{closest:key=>key === '[data-q-watch]'}});
  };
  watch();
  await flush();
  const priority = byId('reward-noise');
  assert(priority?.open);
  assert(window.arseneQOffer.isOpen());
  assert.equal(window.arseneQOffer.show('bossDrop'),false);
  const next = game.playNoiseSequence([{sys:'C'}], {onClose:()=>steps.push('next')});
  original.click();
  assert.equal(byId('ow-noise'),original);
  assert.equal(original.querySelector('p').innerHTML,'B');
  priority.click();
  assert.equal(grants,0);
  priority.click();
  priority.click();
  assert.equal(grants,1);
  assert(!window.arseneQOffer.isOpen());
  original.click();
  await story;
  await flush();
  byId('ow-noise').click();
  await next;
  assert.deepEqual(steps,['reward','story','next']);
  adResult = false;
  watch();
  await flush();
  assert(!byId('reward-noise'));
  assert.equal(grants,1);
}
check().then(()=>console.log('Reward NOISE priority and single grant passed')).catch(error=>{console.error(error);process.exitCode=1;});
