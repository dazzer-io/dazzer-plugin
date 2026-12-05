// The cleanup's own check: each named dead piece is gone, and each protection the plan judges kept is still there.
const fs=require('fs');const has=p=>fs.existsSync(p);const txt=p=>has(p)?fs.readFileSync(p,'utf8'):'';
const left=[];
for(const p of ['plugins/dazzer/config/capture.defaults','plugins/dazzer/assets/dazzer-star.svg','plugins/dazzer/assets/dazzer-star-on-dark.svg','scripts/checks/check-connection-address.mjs','scripts/checks/check-installed-files.mjs']) if(has(p)) left.push(p);
const r=txt('plugins/dazzer/hooks/recall.tsx');
if(/plate/i.test(r)) left.push('recall.tsx still names the plate');
if(/export (function|const) (kinOf|beside|dazzerServers)\b/.test(r)) left.push('recall.tsx still exports helpers nothing imports');
if(/function dazzerServers\([^)]*servers/.test(r)) left.push('dazzerServers still takes the server list it never uses');
if(/sentencesOf/.test(txt('scripts/checks/check-readme-discloses.mjs'))) left.push('check-readme-discloses still traces sentences sent as the person');
if(/unfenced-path/.test(txt('scripts/checks/check-shell-contract.mjs'))) left.push('check-shell-contract keeps the blind rule');
if(!/[Ss]uperseded in part/.test(txt('docs/decisions/0003-one-way-in.md'))) left.push('decision 0003 not marked as replaced');
for(const s of ['plugins/dazzer/scripts/own-place.sh','plugins/dazzer/scripts/capture-sweep.sh']) if(/^read_string\(\)/m.test(txt(s))) left.push(s+' keeps its own copy of the hook-field reader');
if(!has('plugins/dazzer/scripts/hook-input.sh')) left.push('no shared hook-field reader');
const types=txt('plugins/dazzer/types/index.d.ts');
if(/compacted\s*:\s*boolean/.test(types)) left.push('the compacted type still says boolean');
if(/export (function|const|type) (DAZZER_TOOL_SET|DAZZER_OWN_TOOLS|Kin|spelled|serverOf|dazzerOffer|EngineServer|Unlisted|whyUnlisted|settledUnready|holdSeconds|desktopReady)\b/.test(r)) left.push('recall.tsx still exports helpers nothing imports');
// Read within lookNow's own body, so a later function's parameter is not taken for it.
const look=(r.match(/function lookNow[\s\S]*?\n\}/)||[''])[0];
if(/\bservers\b|engineServers/.test(look)) left.push('lookNow still reads the engine server list for nothing');
if(/dazzerServers\([^)]*engineServers/.test(r)) left.push('a Dazzer server lookup still reads the engine server list for nothing');
if(/=== 'person'|by === ['"]person['"]/.test(txt('scripts/checks/check-readme-discloses.mjs'))) left.push('check-readme-discloses still traces sentences sent as the person');
for(const s of ['plugins/dazzer/scripts/own-place.sh','plugins/dazzer/scripts/capture-sweep.sh']){const b=txt(s);
  if(!/^\. "\$\{CLAUDE_PLUGIN_ROOT\}\/scripts\/hook-input\.sh"/m.test(b)) left.push(s+' does not load the shared hook-field reader');
}
if(!/^[a-z_]+\(\)\s*\{/m.test(txt('plugins/dazzer/scripts/hook-input.sh'))) left.push('the shared hook-field reader defines nothing');
// Kept on purpose (plan judging, 5 Dec): each must still be there.
if(!/TEACHING/.test(txt('scripts/checks/check-rules-not-restated.mjs'))) left.push('the paraphrased-rule guard was removed');
if(!has('scripts/checks/check-connection-isolation.mjs')) left.push('the connection isolation check was removed');
if(!/code reader written twice/.test(txt('scripts/checks/check-module-shape.mjs'))) left.push('the shared code reader rule was removed');
// Each kept guard is seen refusing its plant on every generator selftest.
const gen=txt('scripts/generate.mjs');
for(const [said,what] of [['a list that defines what a verb does','the paraphrased-rule guard'],['the code reader written twice','the shared code reader rule']]) if(!gen.includes(said)) left.push(what+' has no selftest plant');
if(!/tapped-with-next-message/.test(txt('plugins/dazzer/scripts/capture-sweep.sh'))) left.push('the early exit before any state change was removed');
if(left.length){console.error('the plugin repository still carries dead weight the scan named, or lost a guard it needs: '+left.join('; '));process.exit(1)}
console.log('no named dead weight left; kept guards present');
