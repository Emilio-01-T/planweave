import { chromium } from "@playwright/test";
import { app } from "./server";
import { strict as assert } from "node:assert";

const config={origin:"",database:":memory:",keys:{demo:crypto.randomUUID()}};
const server=app(config);
const http=Bun.serve({hostname:"127.0.0.1",port:0,fetch:server.web});
config.origin=`http://127.0.0.1:${http.port}`;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM??"/usr/bin/chromium",headless:true});
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}});
  const errors:string[]=[];
  page.on("pageerror",err=>errors.push(err.message));
  page.on("response",res=>{if(res.status()>=400)console.warn(res.status(),new URL(res.url()).pathname)});
  for(const [kind,content,needle] of [
    ["plan","# Piano persistente\n\nProva di recupero","Prova di recupero"],
    ["document","# Documento di prova\n\nUna nota archiviata","Una nota archiviata"],
    ["review","diff --git a/file.ts b/file.ts\n--- a/file.ts\n+++ b/file.ts\n@@ -1 +1 @@\n-const a = 1;\n+const a = 2;\n","file.ts"],
  ]){
    const request=new Request("http://local/publish",{method:"POST",headers:{authorization:"Bearer "+config.keys.demo},body:JSON.stringify({project:"demo",session:"sim",request:kind,title:kind,kind,content})});
    const result=await server.plugin(request);
    assert.equal(result.status,200);
    const item=await result.json();
    await page.goto(item.url);
    const frame=page.frameLocator("iframe").last();
    try {
      await frame.getByText(needle,{exact:false}).first().waitFor({timeout:15000});
    }catch(error){
      console.error(errors,(await frame.locator("body").innerText({timeout:1500})).slice(0,600));
      throw error;
    }
    console.log("OK",kind);
    if(kind==="plan"){
      const next=frame.getByRole("button",{name:"Continue",exact:true});
      if(await next.isVisible())await next.click();
      const gotIt=frame.getByRole("button",{name:"Got it",exact:true});
      while(await gotIt.first().isVisible())await gotIt.first().click();
      await frame.getByRole("button",{name:"Approve",exact:true}).first().click({timeout:4000});
      await page.getByText("Approvato",{exact:true}).first().waitFor({timeout:4000});
    }
  }
  await page.click("#create");
  await page.selectOption("#template","architecture");
  await page.fill("#compose input[name=title]","Prova mappa");
  await page.click("#previewButton");
  await page.locator("#preview .map img").waitFor();
  await page.click("footer button:last-child");
  await page.click("#map");
  await page.locator("#panes .map button[aria-label=API]").click();
  await page.getByText("Analizza impatto").click();
  assert.ok(page.url().endsWith("/api"));
  await page.reload();
  await page.locator("#panes .map .chosen").waitFor();
  assert.deepEqual(errors,[]);
}finally{
  await browser.close();await http.stop(true);server.close();
}
