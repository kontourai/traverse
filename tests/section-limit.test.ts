import { test } from "node:test";
import assert from "node:assert/strict";
import { uniqueSection, recommendResponseLimit } from "../src/index.js";

test("section evidence ends at the next heading, with original offsets",()=>{
  const text = "🟦\r\n### Blue\r\nitem\r\n#### Notes\r\nother";
  const section = uniqueSection(text,"blue")!;
  assert.equal(section.depth,3);
  assert.equal(section.text,"### Blue\r\nitem\r\n");
  assert.equal(text.slice(section.start,section.end),section.text);
  for (const extra of ["\n## BLUE","\n Blue "]) assert.equal(uniqueSection(text+extra,"Blue"),undefined);
  assert.equal(uniqueSection(text,"Blu"),undefined);
  assert.equal(uniqueSection("Blue\n## Blue","Blue"),undefined);
});
test("only explicit cutoffs increase the next limit and only complete low readings reduce it",()=>{
  const low = {limit:400,calls:2,reported:2,cutoffs:0,errors:0,peak:120};
  const steps = [100,200,400,800];
  const next = (patch:Partial<typeof low & {manual:boolean}>)=>recommendResponseLimit(steps,[{...low,...patch},low,low]);
  assert.equal(next({}),200);
  assert.equal(next({cutoffs:1}),800);
  assert.equal(next({cutoffs:1,limit:800}),800);
  assert.equal(next({reported:1,errors:1}),400);
  assert.equal(next({reported:1}),400);
  assert.equal(next({manual:true,peak:90}),100);
  assert.equal(next({manual:true,limit:300,cutoffs:1}),400);
  assert.equal(next({cutoffs:-1}),100);
  assert.equal(recommendResponseLimit(steps,[]),100);
  assert.throws(()=>recommendResponseLimit([4,4],[]));
});
