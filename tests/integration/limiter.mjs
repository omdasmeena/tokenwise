// Execute the actual Lua with deterministic Redis-command fixtures.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const { lua, lauxlib, lualib, to_luastring, to_jsstring } =
  createRequire(resolve(process.argv[2], "package.json"))("fengari");
const script = readFileSync("src/server/admission.ts", "utf8").split("limitScript = `")[1].split("`")[0];
const state = lauxlib.luaL_newstate();
lualib.luaL_openlibs(state);
const fixture = `
local counters,ttl={},{}
KEYS={'minute','daily'}
ARGV={'5','60','20','86400'}
redis={call=function(op,key,value)
  if op=='GET' then return counters[key] and tostring(counters[key]) end
  if op=='PTTL' then return ttl[key] end
  if op=='INCR' then counters[key]=(counters[key] or 0)+1; return counters[key] end
  if op=='EXPIRE' then ttl[key]=tonumber(value)*1000; return 1 end
  error('unexpected command')
end}
local function admit()
${script}
end
for i=1,5 do assert(admit()==0) end
assert(ttl.daily==86400000 and ttl.minute==60000)
assert(admit()==60 and counters.daily==5 and counters.minute==5)
ttl.minute=13001
assert(admit()==14)
counters.daily=20
ttl.daily=200001
assert(admit()==201)
counters.minute=nil
assert(admit()==201 and counters.minute==nil)
ttl.daily=-1
assert(admit()==-1)
ttl.daily=60000
for _,bad in ipairs({'-1','1.5','0','01','broken'}) do
  counters.daily=bad
  assert(admit()==-1 and counters.minute==nil and counters.daily==bad)
end
counters.daily=19
assert(admit()==0 and counters.minute==1 and counters.daily==20)
assert(admit()==60 and counters.minute==1)
print('Lua limits, TTL, atomic denial and invalid counters passed')
`;
if (lauxlib.luaL_dostring(state, to_luastring(fixture))) throw Error(to_jsstring(lua.lua_tostring(state, -1)));
