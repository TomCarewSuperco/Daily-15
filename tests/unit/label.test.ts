import { test } from "node:test";
import assert from "node:assert/strict";
import { labelWarnings, parseLabel } from "../../src/app/labelParse";

// Text as the recogniser returned it for test photos of real-style UK labels, misreads included.
const CEREAL_PSM4 = `NUTRITION
| Typical values   Per 100g] Per serving (45g)
1631kJ ~~ 734kJ

Energy               380kcal  175kcal

Fat                   8.19        3.69              BB
“of which saturates 1.49     0.69
‘Carbohydrate       60.49      27.29
of which sugars 1.19        0.59              oo
Fibre                 9.09        41g
Protein               13.59      6.19              oo

salt                001g [<001g`;

const CEREAL_PSM6 = `NUTRITION

[ Typical values   Per 100g | Per serving (45g)
Energy               16314)    734kJ            BN

cal 175kcal

Fat                   8.19        3.69              BB
“of which saturates 1.49     0.69
‘Carbohydrate       60.49      27.29
of which sugars 1.19        0.59              oo
Fibre                 9.09        41g
Protein               13.59      6.19              oo
salt                     001g |<0.01g                |`;

const DRINK = `Nutrition Information

100mi        per bottle 330ml
Energy                                     185kJ        611kJ
44kcal       145kcal
Fat                                          Og            Og
of which saturates                       Og            Og
Carbohydrate                             10.69        35.09
of which sugars                         10.69        35.09
Protein                                     Og            Og
Salt

0.02¢g            0.07g`;

test("a cereal label: per 100 g values, serving size, and 'g' misread as 9", () => {
  for (const text of [CEREAL_PSM4, CEREAL_PSM6]) {
    const p = parseLabel(text);
    assert.equal(p.basis, "100g");
    assert.equal(p.servingSize, 45);
    assert.deepEqual({ ...p.values, kcal: undefined }, { fat: 8.1, satFat: 1.4, carbs: 60.4, sugars: 1.1, fibre: 9, protein: 13.5, salt: 0.01, kcal: undefined });
    assert.ok(Math.abs(p.values.kcal! - 389) <= 3, `kcal ${p.values.kcal}`);
    assert.deepEqual(labelWarnings(p), []);
  }
});

test("a drink label per 100 ml, with O for 0 and salt on the next line", () => {
  const p = parseLabel(DRINK);
  assert.equal(p.basis, "100ml");
  assert.equal(p.servingSize, 330);
  assert.deepEqual(p.values, { fat: 0, satFat: 0, carbs: 10.6, sugars: 10.6, protein: 0, salt: 0.02, kcal: 44 });
});

test("a clean label typed out", () => {
  const p = parseLabel("Per 100g\nEnergy 2252kJ / 539kcal\nFat 30.9g\nof which saturates 10.6g\nCarbohydrate 57.5g\nof which sugars 56.3g\nFibre 3.4g\nProtein 6.3g\nSalt 0.107g");
  assert.equal(p.values.kcal, 539);
  assert.equal(p.values.sugars, 56.3);
  assert.equal(p.values.salt, 0.107);
  assert.equal(p.found, 8);
});

test("warnings catch figures that can't be right", () => {
  const p = parseLabel("Per 100g\nEnergy 250kcal\nFat 60g\nCarbohydrate 50g\nof which sugars 70g\nProtein 10g");
  const w = labelWarnings(p);
  assert.ok(w.some((x) => x.includes("more than 100 g")));
  assert.ok(w.some((x) => x.includes("Sugars are higher")));
});
