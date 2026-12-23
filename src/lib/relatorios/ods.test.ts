import { strFromU8, unzipSync } from "fflate";
import { expect, it } from "vitest";
import { ods } from "./ods";

it("gera .ods com o mimetype primeiro e o texto escapado", () => {
  const bytes = ods([["Placa", "Nota"], ["AAA0A00", '=1+1 <&"']]);
  expect(strFromU8(bytes.slice(30, 38))).toBe("mimetype");
  const conteudo = strFromU8(unzipSync(bytes)["content.xml"]!);
  expect(conteudo).toContain("<text:p>=1+1 &lt;&amp;&quot;</text:p>");
});
